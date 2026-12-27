import { describe, expect, it } from "vitest";

import { intToIp } from "./int-to-ip";
import {
  addressToPoint,
  cidrToBlock,
  pointToAddress,
  reservedAddresses,
} from "./ip-map";

describe("ip map", () => {
  it.each([0, 1, 2, 0x0a140001, 0xac110000, 0xffffffff])(
    "converts address %i to a point and back",
    address => {
      const { x, y } = addressToPoint(address);
      expect(pointToAddress(x, y)).toBe(address);
    },
  );

  it.each([
    ["10.0.0.0/8", 4096, 4096],
    ["10.20.4.0/23", 32, 16],
    ["172.17.0.0/16", 256, 256],
    ["10.0.0.1/32", 1, 1],
  ])("draws %s as one %i x %i rectangle", (cidr, width, height) => {
    const block = cidrToBlock(cidr);
    expect(block).toMatchObject({ width, height });

    // First and last addresses are opposite corners
    expect(addressToPoint(block.start + block.size - 1)).toEqual({
      x: block.x + width - 1,
      y: block.y + height - 1,
    });
  });

  it("ignores the host bits", () => {
    expect(cidrToBlock("10.8.0.1/24")).toEqual(cidrToBlock("10.8.0.0/24"));
  });

  it.each([
    ["10.20.0.0/27", ["10.20.0.0", "10.20.0.31"]],
    ["10.20.4.0/23", ["10.20.4.0", "10.20.5.255"]],
    ["192.168.0.0/31", []],
    ["192.168.0.1/32", []],
  ])("finds the reserved addresses of %s", (cidr, ips) => {
    expect(reservedAddresses(cidrToBlock(cidr)).map(intToIp)).toEqual(ips);
  });
});
