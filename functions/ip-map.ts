import { ipToInt } from "./ip-to-int";

export type Block = {
  start: number;
  size: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

// The map is a Z-order curve: even bits of the address give x, odd bits give y.
// Every CIDR block is then one rectangle, and neighbour blocks stay close.
// Idea from https://github.com/ArGJolan/cidr-visualizer
export const MAP_SIZE = 2 ** 16;

export function addressToPoint(address: number) {
  let x = 0;
  let y = 0;
  for (let bit = 0; bit < 16; bit++) {
    x |= ((address >>> (2 * bit)) & 1) << bit;
    y |= ((address >>> (2 * bit + 1)) & 1) << bit;
  }
  return { x, y };
}

export function pointToAddress(x: number, y: number) {
  let address = 0;
  for (let bit = 0; bit < 16; bit++) {
    address |= ((x >>> bit) & 1) << (2 * bit);
    address |= ((y >>> bit) & 1) << (2 * bit + 1);
  }
  return address >>> 0;
}

export function cidrToBlock(cidr: string): Block {
  const [ip = "", prefix = "32"] = cidr.split("/");
  const hostBits = 32 - parseInt(prefix, 10);
  const size = 2 ** hostBits;
  // ipToInt is negative from 128.0.0.0
  const start = Math.floor((ipToInt(ip) >>> 0) / size) * size;

  return {
    start,
    size,
    ...addressToPoint(start),
    width: 2 ** Math.ceil(hostBits / 2),
    height: 2 ** Math.floor(hostBits / 2),
  };
}

/** Network and broadcast addresses. A /31 or a /32 has none. */
export function reservedAddresses({ start, size }: Block) {
  return size < 4 ? [] : [start, start + size - 1];
}
