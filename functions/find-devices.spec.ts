import { describe, expect, it } from "vitest";

import { findDevices } from "./find-devices";

const networks = [
  {
    name: "Servers",
    cidr: "10.20.4.0/23",
    color: "red",
    devices: [
      { name: "garage-1", ip: "10.20.4.11", mac: "BC:24:11:10:02:40" },
      { name: "Gitea", ip: "10.20.4.21", mac: "BC:24:11:7E:7C:7F" },
    ],
  },
  {
    name: "Admin",
    cidr: "10.20.0.0/27",
    color: "green",
    devices: [{ name: "TV", ip: "10.20.0.5" }],
  },
  { name: "Guests", cidr: "10.20.8.0/24", color: "blue" },
];

describe("findDevices", () => {
  it.each([
    ["", ["garage-1", "Gitea", "TV"]],
    ["GAR", ["garage-1"]],
    [" gitea ", ["Gitea"]],
    ["4.11", ["garage-1"]],
    ["servers", ["garage-1", "Gitea"]],
    ["11:7e", ["Gitea"]],
    ["7e", []],
    ["nope", []],
  ])("finds devices by name, ip, mac or network: '%s'", (search, names) => {
    const found = findDevices(networks, search);
    expect(found.flatMap(n => n.devices.map(d => d.name))).toEqual(names);
  });

  it("removes the networks without a matching device", () => {
    expect(findDevices(networks, "").map(n => n.name)).toEqual([
      "Servers",
      "Admin",
    ]);
  });
});
