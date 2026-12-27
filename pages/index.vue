<template>
  <div class="flex-col">
    <!-- Above the full screen map, and as wide as its list -->
    <nav
      class="relative z-10 grid grid-cols-3 gap-1 w-72 h-10 p-1 mt-4 mr-4 ml-auto bg-white rounded-xl shadow-md select-none"
      aria-label="Views"
    >
      <NuxtLink
        v-for="(path, name) in tabs"
        :key="name"
        class="flex justify-center items-center text-sm font-semibold rounded-lg transition-colors"
        :class="
          mode === name
            ? 'bg-orange-300 text-slate-900'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        "
        :to="{ path, query: $route.query }"
      >
        {{ name }}
      </NuxtLink>
    </nav>

    <div class="w-full flex justify-center mt-4">
      <div
        v-if="badNetwork != null"
        id="notification"
        class="notification"
        :class="{
          show: badNetwork != null,
        }"
        s
      >
        ⚠️ {{ badNetwork.cidr }} is not a private network ({{
          badNetwork.name
        }})
      </div>

      <div
        v-if="mode === 'Networks'"
        class="container flex w-full"
        :class="{
          'mt-16': badNetwork != null,
        }"
      >
        <Card
          v-for="network of networks"
          :key="network.name"
          :network="network"
          :conflicts="conflicts"
          @click="
            selectedNetwork = network;
            detailsOpened = true;
          "
        />
      </div>

      <div v-if="mode === 'Devices'" class="w-full max-w-7xl px-4 mb-8">
        <input
          v-model="search"
          type="search"
          aria-label="Find a device by name, IP, MAC or network"
          placeholder="Find a device by name, IP, MAC or network"
          class="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg shadow-sm"
        />
        <p class="my-3 text-sm text-gray-600" role="status">
          {{ countDevices(foundNetworks) }} of
          {{ countDevices(networks) }} devices
        </p>
        <DeviceList
          v-if="foundNetworks.length > 0"
          :networks="foundNetworks"
        />
        <p v-else class="mt-8 text-center text-gray-600">No device found</p>
      </div>

      <NetworkMap v-if="mode === 'Map'" :networks="networks" />

      <SidePanel
        v-if="selectedNetwork"
        :network="selectedNetwork"
        :opened="detailsOpened"
        @close="detailsOpened = false"
      />
    </div>
  </div>
</template>

<script lang="ts">
import { checkConflicts } from "../functions/check-conflicts";
import { findDevices } from "../functions/find-devices";
import { isPrivateCIDR } from "../functions/is-private-network";
import type { Network } from "~/types/network";

const tabs = { Networks: "/", Devices: "/devices", Map: "/map" };

type Store = {
  badNetwork: Network | null;
  selectedNetwork: Network | null;
  detailsOpened: boolean;
  networks: Array<Network>;
  conflicts: Array<{ networkA: string; networkB: string }>;
  search: string;
};

export default {
  data(): Store & { tabs: typeof tabs } {
    return {
      tabs,
      badNetwork: null,
      detailsOpened: false,
      networks: [],
      selectedNetwork: null,
      conflicts: [],
      search: String(this.$route.query.search ?? ""),
    };
  },
  computed: {
    mode(): keyof typeof tabs {
      const { view } = this.$route.params;
      return view === "map" ? "Map" : view ? "Devices" : "Networks";
    },
    foundNetworks() {
      return findDevices(this.networks, this.search);
    },
  },
  watch: {
    // In the URL, so that a refresh keeps it
    search(search: string) {
      this.$router.replace({
        query: { ...this.$route.query, search: search || undefined },
      });
    },
  },
  mounted() {
    const $route = useRoute();
    if ($route.query.data) {
      const decodeData = JSON.parse(atob($route.query.data as string));
      this.networks = decodeData;

      this.conflicts = checkConflicts(this.networks);
      for (const network of this.networks) {
        if (!isPrivateCIDR(network.cidr)) {
          this.badNetwork = network;
        }
      }

      // Upgrade selected network if panel is open
      if (this.selectedNetwork) {
        const selectedNetwork = this.networks
          .filter(network => network.name === this.selectedNetwork?.name)
          .at(0);
        if (selectedNetwork) {
          this.selectedNetwork = selectedNetwork;
        }
      }
    } else {
      this.fetchData();
      setInterval(this.fetchData, 1000);
    }
  },
  methods: {
    countDevices(networks: Array<Network>) {
      return networks.flatMap(network => network.devices ?? []).length;
    },
    async fetchData() {
      const data = await $fetch("/api/");
      this.networks = data;

      this.conflicts = checkConflicts(this.networks);
      for (const network of this.networks) {
        if (!isPrivateCIDR(network.cidr)) {
          this.badNetwork = network;
        }
      }

      // Upgrade selected network if panel is open
      if (this.selectedNetwork) {
        const selectedNetwork = this.networks
          .filter(network => network.name === this.selectedNetwork?.name)
          .at(0);
        if (selectedNetwork) {
          this.selectedNetwork = selectedNetwork;
        }
      }
    },
  },
};
</script>

<script setup lang="ts">
// Same key for every view: switching view must not remount the page
definePageMeta({ path: "/:view(devices|map)?", key: "inventory" });
</script>

<style>
body {
  font-family: "Poppins", sans-serif;
  margin: 0;
  padding: 0;
  background-color: #f7f7f7;
  position: relative;
}

.notification {
  background-color: #f44336;
  color: white;
  padding: 16px;
  font-size: 18px;
  font-weight: bold;
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  text-align: center;
  z-index: 1000;
  display: none;
  transition: transform 0.3s ease-out;
}

.notification.show {
  transform: translateY(0);
  display: inline;
}

.container {
  display: grid;
  gap: 20px;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  padding: 40px;
}

.network-card {
  background-color: white;
  border-radius: 10px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  overflow: hidden;
  transition:
    transform 0.3s ease,
    box-shadow 0.3s ease;
  cursor: pointer;
}

.network-card:hover {
  transform: translateY(-10px);
  box-shadow: 0 6px 12px rgba(0, 0, 0, 0.2);
}

.network-header {
  padding: 15px;
  color: white;
  font-size: 20px;
  font-weight: 600;
  text-align: center;
  position: relative;
}

.conflict-icon {
  position: absolute;
  top: 50%;
  right: 15px;
  transform: translateY(-50%);
  cursor: pointer;
  font-size: 20px;
  color: #ff6b6b;
}

.network-header:hover .conflict-icon {
  display: block;
}

.conflict-text {
  font-size: 12px;
  color: #ff6b6b;
}

.network-details {
  font-family: "Poppins", sans-serif;
  font-size: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.details-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.details-item .label {
  font-weight: 600;
  font-size: 16px;
}

.details-item .value {
  font-weight: 400;
  color: #333;
  font-size: 16px;
}

.usable-range {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #eee;
  font-size: 16px;
}

.network-footer {
  padding: 10px;
  text-align: center;
  background-color: #f1f1f1;
  border-top: 1px solid #eee;
  display: flex;
  justify-content: center;
  gap: 12px;
  bottom: 0px;
}

.badge {
  display: inline-block;
  background-color: #64b5f6;
  color: white;
  border-radius: 12px;
  padding: 6px 12px;
  font-size: 14px;
  font-weight: 600;
}

.side-panel-content {
  padding: 20px;
}

.side-panel-close {
  position: absolute;
  top: 15px;
  right: 15px;
  font-size: 20px;
  cursor: pointer;
}

@media (max-width: 768px) {
  .container {
    padding: 20px;
    grid-template-columns: 1fr;
  }

  .side-panel {
    width: 100%;
  }
}

.details-grid {
  padding: 15px;
}
</style>
