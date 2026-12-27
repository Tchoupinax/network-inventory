import type { Network } from "../types/network";

/** Networks with only their matching devices, without the empty ones. */
export function findDevices(networks: Array<Network>, search: string) {
  const query = search.trim().toLowerCase();

  return networks
    .map(network => ({
      ...network,
      devices: (network.devices ?? []).filter(
        ({ ip, mac, name }) =>
          network.name.toLowerCase().includes(query) ||
          name.toLowerCase().includes(query) ||
          ip.includes(query) ||
          // Without a colon, "11" would match most MAC addresses
          (query.includes(":") && mac?.toLowerCase().includes(query)),
      ),
    }))
    .filter(({ devices }) => devices.length > 0);
}
