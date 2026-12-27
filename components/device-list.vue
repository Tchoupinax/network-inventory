<template>
  <div class="gap-5 sm:columns-2 lg:columns-3">
    <section
      v-for="network in networks"
      :key="network.name"
      class="mb-5 break-inside-avoid overflow-hidden bg-white rounded-xl shadow"
    >
      <header
        class="px-4 py-3 border-l-4"
        :style="{
          borderColor: network.color,
          backgroundColor: `color-mix(in srgb, ${network.color} 18%, white)`,
        }"
      >
        <div class="flex justify-between gap-3">
          <h2 class="font-semibold text-gray-900">{{ network.name }}</h2>
          <span class="text-sm leading-6 text-gray-700">
            {{ network.devices?.length }}
          </span>
        </div>
        <p class="text-xs text-gray-700">
          <span class="font-mono">{{ network.cidr }}</span>
          <template v-if="network.vlan"> · VLAN {{ network.vlan }}</template>
        </p>
      </header>

      <ul class="divide-y divide-gray-100">
        <li
          v-for="device in network.devices"
          :key="device.ip"
          class="flex justify-between items-center gap-3 min-h-[53px] px-4 py-2 hover:bg-gray-50"
        >
          <img
            v-if="device.icon"
            :src="device.icon"
            alt=""
            class="shrink-0 w-5 h-5 object-contain"
          />
          <span class="grow min-w-0 break-words text-sm text-gray-900">
            {{ device.name }}
          </span>
          <span class="shrink-0 font-mono text-right">
            <span class="block text-sm text-gray-900">{{ device.ip }}</span>
            <span v-if="device.mac" class="block text-xs text-gray-500">
              {{ device.mac }}
            </span>
          </span>
        </li>
      </ul>
    </section>
  </div>
</template>

<script lang="ts">
import type { PropType } from "vue";

import type { Network } from "~/types/network";

export default {
  props: {
    networks: {
      type: Array as PropType<Array<Network>>,
      required: true,
    },
  },
};
</script>
