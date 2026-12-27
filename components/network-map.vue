<template>
  <div class="fixed inset-0 overflow-hidden select-none">
        <svg
          ref="map"
          class="block w-full h-full bg-slate-950 cursor-grab active:cursor-grabbing touch-none select-none"
          role="img"
          aria-label="Map of the IP addresses used by each network"
          @wheel.prevent="onWheel"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerleave="hovered = null"
        >
          <rect
            v-for="(block, index) in lightBlocks"
            :key="index"
            v-bind="toBox(block)"
            class="fill-slate-50"
          />

          <!-- Below the networks, which are see-through -->
          <g v-for="cell in gridCells" :key="cell.cidr">
            <rect
              v-bind="cell.box"
              fill="none"
              :class="cell.isPrivate ? 'stroke-slate-200' : 'stroke-slate-800'"
            />
            <text
              v-if="cell.isPrivate && !deviceNames.has(cell.ip) && !reservedIps.has(cell.ip)"
              v-bind="cellLabel(cell)"
              class="font-mono fill-slate-500"
            >
              {{ cell.label }}
            </text>
          </g>

          <g v-for="{ network, box } in visibleNetworks" :key="network.name">
            <rect
              v-bind="networkShape(box)"
              :fill="network.color"
              fill-opacity="0.25"
              :stroke="network.color"
            />
            <template v-if="showDevices">
              <template v-for="ip in reservedIps" :key="ip">
                <svg
                  v-if="isIpInCidr(ip, network.cidr)"
                  v-bind="deviceShape(ip)"
                  viewBox="0 0 100 100"
                >
                  <rect
                    width="100"
                    height="100"
                    :rx="(100 * deviceShape(ip).rx) / deviceShape(ip).width"
                    class="fill-slate-950"
                  />
                  <!-- Forbidden sign -->
                  <g fill="none" stroke-width="7" class="stroke-red-500">
                    <circle cx="50" cy="50" r="24" />
                    <path d="M33 33 67 67" />
                  </g>
                  <text
                    v-if="showDeviceNames"
                    x="13"
                    y="23"
                    class="font-mono text-[15px] font-semibold fill-slate-300"
                  >
                    {{ ip.split(".")[3] }}
                  </text>
                </svg>
              </template>
              <g v-for="device in network.devices" :key="device.ip">
                <rect
                  v-bind="deviceShape(device.ip)"
                  :fill="showDeviceNames ? 'white' : network.color"
                  :stroke="showDeviceNames ? network.color : 'none'"
                  stroke-width="1.5"
                />
                <foreignObject
                  v-if="showDeviceNames"
                  v-bind="deviceShape(device.ip)"
                  class="pointer-events-none"
                >
                  <div
                    class="flex flex-col justify-between items-start h-full leading-tight"
                    :style="{ padding: `${text.padding}px` }"
                  >
                    <div class="flex justify-between items-start w-full">
                    <span
                      class="px-[0.45em] py-[0.15em] font-mono font-semibold text-slate-900 rounded-[0.4em]"
                      :style="{
                        fontSize: `${text.number}px`,
                        backgroundColor: `color-mix(in srgb, ${network.color} 35%, white)`,
                      }"
                    >
                      {{ device.ip.split(".")[3] }}
                    </span>
                      <img
                        v-if="device.icon"
                        :src="device.icon"
                        alt=""
                        class="object-contain"
                        :style="{
                          width: `${text.icon}px`,
                          height: `${text.icon}px`,
                        }"
                      />
                    </div>
                    <span
                      class="w-full font-semibold text-slate-900 break-words line-clamp-3"
                      :style="{ fontSize: `${text.name}px` }"
                    >
                      {{ device.name }}
                    </span>
                  </div>
                </foreignObject>
              </g>
            </template>
          </g>
        </svg>

        <div
          v-for="{ network, title } in titles"
          :key="network.name"
          class="absolute top-0 left-0 flex items-center gap-2 h-7 px-2.5 text-sm bg-white rounded-full shadow-md pointer-events-none"
          :style="{
            transform: `translate(${title.x}px, ${title.y}px)`,
            maxWidth: `${title.width}px`,
          }"
        >
          <span
            class="shrink-0 w-2.5 h-2.5 rounded-full"
            :style="{ backgroundColor: network.color }"
          ></span>
          <span class="font-semibold text-slate-900 truncate">
            {{ network.name }}
          </span>
          <span
            v-if="title.showCidr"
            class="shrink-0 font-mono text-xs text-slate-500"
          >
            {{ network.cidr }}
          </span>
        </div>

      <header
        ref="info"
        class="absolute top-[4.5rem] lg:top-4 left-4 max-w-[calc(100%-2rem)] px-4 py-3 bg-white rounded-xl shadow-xl"
      >
        <p class="text-sm text-slate-600 truncate" role="status">
          <template v-if="hovered">
            <span class="font-mono font-semibold text-slate-900">
              {{ hovered.ip }}
            </span>
            · {{ hovered.network ?? (hovered.isPrivate ? "Free" : "Public") }}
            <template v-if="hovered.device">
              · <strong class="text-slate-900">{{ hovered.device }}</strong>
            </template>
            <template v-if="reservedIps.has(hovered.ip)"> · Reserved </template>
          </template>
          <template v-else>Drag to move, scroll to zoom</template>
        </p>

        <ul class="flex gap-4 mt-2 text-xs text-slate-600">
          <li
            v-for="(color, name) in {
              Free: 'bg-slate-50',
              Network: 'bg-blue-200',
              'Public or reserved': 'bg-slate-950',
            }"
            :key="name"
            class="flex items-center gap-1.5"
          >
            <span
              class="w-3 h-3 border border-slate-300 rounded"
              :class="color"
            ></span>
            {{ name }}
          </li>
        </ul>
      </header>
        <div
          class="absolute left-4 bottom-[calc(35%+2rem)] lg:bottom-4 flex overflow-hidden bg-white divide-x divide-slate-200 rounded-lg shadow-xl"
        >
          <button
            v-for="button in [
              { label: 'Zoom out', text: '−', action: () => zoomCenter(0.5) },
              { label: 'Zoom in', text: '+', action: () => zoomCenter(2) },
              { label: 'Reset the view', text: 'Reset', action: resetView },
            ]"
            :key="button.label"
            class="px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            :aria-label="button.label"
            @click="button.action"
          >
            {{ button.text }}
          </button>
        </div>
    <section
      ref="list"
      class="absolute right-4 bottom-4 left-4 h-[35%] lg:top-[4.5rem] lg:left-auto lg:w-72 lg:h-auto flex flex-col overflow-hidden bg-white rounded-xl shadow-xl"
    >
      <h2
        class="px-5 py-3 text-sm font-semibold text-slate-900 border-b border-slate-100"
      >
        Networks
        <span class="font-normal text-slate-500">{{ networks.length }}</span>
      </h2>
      <ul class="overflow-y-auto p-2">
        <li v-for="network in networks" :key="network.name">
          <button
            class="flex items-center gap-3 w-full px-3 py-1.5 text-left rounded-lg hover:bg-slate-100"
            @click="showBlock(network.cidr)"
          >
            <span
              class="shrink-0 w-1 h-8 rounded-full"
              :style="{ backgroundColor: network.color }"
            ></span>
            <span class="min-w-0">
              <span class="block text-sm font-medium text-slate-900 truncate">
                {{ network.name }}
              </span>
              <span class="block font-mono text-xs text-slate-500">
                {{ network.cidr }}
              </span>
            </span>
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<script lang="ts">
import type { PropType } from "vue";

import { intToIp } from "../functions/int-to-ip";
import {
  addressToPoint,
  type Block,
  cidrToBlock,
  MAP_SIZE,
  pointToAddress,
  reservedAddresses,
} from "../functions/ip-map";
import { isIpInCidr } from "../functions/is-ip-in-cidr";
import { isPrivateCIDR } from "../functions/is-private-network";
import type { Network } from "~/types/network";

// Pixels per address
const MAX_SCALE = 150;
const MIN_CELL_WIDTH = 110;
const PRIVATE_RANGES = ["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"];

type Box = Pick<Block, "x" | "y" | "width" | "height">;

type Store = {
  // Map coordinates of the top left corner
  x: number;
  y: number;
  scale: number;
  width: number;
  height: number;
  // Part of the map that no panel covers
  free: Box;
  ready: boolean;
  hovered: { ip: string; isPrivate: boolean; network?: string; device?: string } | null;
  observer: ResizeObserver | null;
  saveTimer?: ReturnType<typeof setTimeout>;
};

export default {
  props: {
    networks: {
      type: Array as PropType<Array<Network>>,
      required: true,
    },
  },
  data(): Store {
    return {
      x: 0,
      y: 0,
      scale: 1,
      width: 0,
      height: 0,
      free: { x: 0, y: 0, width: 0, height: 0 },
      ready: false,
      hovered: null,
      observer: null,
    };
  },
  computed: {
    // Center and zoom, so that it also works in another window size
    view() {
      const { left, top } = this.freeCenter();
      const x = this.x + left / this.scale;
      const y = this.y + top / this.scale;
      return `${x.toFixed(3)},${y.toFixed(3)},${this.scale.toPrecision(5)}`;
    },
    // A public network stays readable too
    lightBlocks() {
      return [
        ...PRIVATE_RANGES,
        ...this.networks.map(({ cidr }) => cidr),
      ].map(cidrToBlock);
    },
    // Biggest first, so a network inside another one stays visible
    blocks() {
      return this.networks
        .map(network => ({ network, block: cidrToBlock(network.cidr) }))
        .sort((a, b) => b.block.size - a.block.size);
    },
    visibleNetworks() {
      return this.blocks
        .map(item => ({ ...item, box: this.toBox(item.block) }))
        .filter(
          ({ box }) =>
            box.x < this.width &&
            box.y < this.height &&
            box.x + box.width > 0 &&
            box.y + box.height > 0,
        );
    },
    gridCells() {
      if (!this.ready) {
        return [];
      }
      // Smallest square blocks (/32, /30, /28...) wide enough for a label
      const level = this.showDeviceNames
        ? 0
        : Math.min(16, Math.ceil(Math.log2(MIN_CELL_WIDTH / this.scale)));
      const side = 2 ** level;
      const right = Math.min(MAP_SIZE, this.x + this.width / this.scale);
      const bottom = Math.min(MAP_SIZE, this.y + this.height / this.scale);
      const first = (value: number) =>
        Math.max(0, Math.floor(value / side) * side);

      const cells = [];
      for (let x = first(this.x); x < right; x += side) {
        for (let y = first(this.y); y < bottom; y += side) {
          const ip = intToIp(pointToAddress(x, y));
          const cidr = `${ip}/${32 - 2 * level}`;
          cells.push({
            ip,
            cidr,
            label: level === 0 ? ip.split(".")[3] : cidr,
            isPrivate:
              isPrivateCIDR(ip) &&
              isPrivateCIDR(
                intToIp(pointToAddress(x + side - 1, y + side - 1)),
              ),
            box: this.toBox({ x, y, width: side, height: side }),
          });
        }
      }
      return cells;
    },
    // Inside the visible part of the network, in the first place without square:
    // left, right, then center, at the top or at the bottom.
    // Without its CIDR, then above the network, when there is not enough room.
    titles() {
      const height = 28;
      const gap = 8;
      const { free } = this;

      return this.visibleNetworks.flatMap(({ network, block, box }) => {
        const left = Math.max(free.x, box.x) + gap;
        const top = Math.max(free.y, box.y) + gap;
        const right = Math.min(free.x + free.width, box.x + box.width) - gap;
        const bottom =
          Math.min(free.y + free.height, box.y + box.height) - gap;
        if (right - left < 50 || bottom - top < height) {
          return [];
        }

        const squares = this.showDevices
          ? [
              ...(network.devices ?? []).map(({ ip }) => ip),
              ...reservedAddresses(block).map(intToIp),
            ].map(ip => this.deviceShape(ip))
          : [];
        // Estimated: about 9 px per letter, 8 px in the CIDR
        const nameWidth = Math.min(right - left, 40 + network.name.length * 9);
        const fullWidth = nameWidth + 8 + network.cidr.length * 8;

        for (const showCidr of [true, false]) {
          const width = showCidr ? fullWidth : nameWidth;
          if (width > right - left) {
            continue;
          }
          const place = [top, bottom - height]
            .flatMap(y =>
              [left, right - width, (left + right - width) / 2].map(x => ({
                x,
                y,
              })),
            )
            .find(({ x, y }) =>
              squares.every(
                square =>
                  square.x > x + width ||
                  square.x + square.width < x ||
                  square.y > y + height ||
                  square.y + square.height < y,
              ),
            );
          if (place) {
            return [{ network, title: { ...place, width, showCidr } }];
          }
        }

        const y = Math.max(free.y, box.y - height - 4);
        return [
          { network, title: { x: left, y, width: nameWidth, showCidr: false } },
        ];
      });
    },
    showDevices() {
      return this.scale >= 12;
    },
    // In pixels, for the size of one address
    spacing() {
      const limit = (ratio: number, min: number, max: number) =>
        Math.min(max, Math.max(min, this.scale * ratio));
      return {
        gap: limit(0.04, 1, 3),
        border: limit(0.08, 1, 2),
        padding: limit(0.08, 1, 5),
        radius: limit(0.15, 1.5, 8),
      };
    },
    // Text of one address, in pixels: it grows with the zoom
    text() {
      return {
        padding: this.scale * 0.07,
        icon: this.scale * 0.26,
        number: Math.max(10, this.scale * 0.115),
        name: Math.max(9, this.scale * 0.105),
      };
    },
    showDeviceNames() {
      return this.scale >= 72;
    },
    // A device can still use one, like a router on a WireGuard network
    reservedIps() {
      return new Set(
        this.blocks
          .flatMap(({ block }) => reservedAddresses(block).map(intToIp))
          .filter(ip => !this.deviceNames.has(ip)),
      );
    },
    deviceNames() {
      return new Map(
        this.networks.flatMap(({ devices = [] }) =>
          devices.map(({ ip, name }) => [ip, name] as const),
        ),
      );
    },
  },
  watch: {
    networks: "start",
  },
  mounted() {
    const map = this.$refs.map as SVGSVGElement;
    this.observer = new ResizeObserver(() => {
      const before = this.freeCenter();
      this.width = map.clientWidth;
      this.height = map.clientHeight;
      this.free = this.measureFree();
      // Keep the same address in the center
      const after = this.freeCenter();
      this.x += (before.left - after.left) / this.scale;
      this.y += (before.top - after.top) / this.scale;
      this.start();
    });
    this.observer.observe(map);
  },
  unmounted() {
    this.observer?.disconnect();
    clearTimeout(this.saveTimer);
  },
  methods: {
    isIpInCidr,
    measureFree() {
      const info = this.$refs.info as HTMLElement;
      const list = this.$refs.list as HTMLElement;
      const gap = 16;
      // The tabs of the page end at 56 px
      const y = Math.max(56, info.offsetTop + info.offsetHeight) + gap;
      const listOnRight = list.offsetLeft > this.width / 2;

      return {
        x: 0,
        y,
        width: listOnRight ? list.offsetLeft - gap : this.width,
        height: (listOnRight ? this.height : list.offsetTop) - gap - y,
      };
    },
    // Networks and map size arrive in any order
    start() {
      if (!this.ready && this.width > 0 && this.networks.length > 0) {
        this.ready = true;
        this.restoreView();
        // After the first view, which is not a choice of the user
        this.$nextTick(() => this.$watch("view", this.saveView));
      }
    },
    // In the URL, so that a refresh keeps the view
    saveView(view: string) {
      clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(() => {
        this.$router.replace({ query: { ...this.$route.query, map: view } });
      }, 200);
    },
    restoreView() {
      const [x = NaN, y = NaN, scale = NaN] = String(this.$route.query.map)
        .split(",")
        .map(Number);
      if (![x, y, scale].every(Number.isFinite) || scale <= 0) {
        this.resetView();
        return;
      }
      this.scale = this.limitScale(scale);
      const { left, top } = this.freeCenter();
      this.x = x - left / this.scale;
      this.y = y - top / this.scale;
    },
    toBox({ x, y, width, height }: Box): Box {
      return {
        x: (x - this.x) * this.scale,
        y: (y - this.y) * this.scale,
        // Keep small networks visible from far away
        width: Math.max(4, width * this.scale),
        height: Math.max(4, height * this.scale),
      };
    },
    cellLabel({ ip, box }: { ip: string; box: Box }) {
      if (!this.showDeviceNames) {
        return { x: box.x + 10, y: box.y + box.height - 34, "font-size": 10 };
      }
      // Same place as the number of a device
      const { x, y } = this.deviceShape(ip);
      const { padding, number } = this.text;
      return {
        x: x + padding + number * 0.45,
        y: y + padding + number * 1.05,
        "font-size": number,
      };
    },
    // From outside to inside: gap, border, padding, device
    networkShape({ x, y, width, height }: Box) {
      const { gap, border, padding, radius } = this.spacing;
      const smallest = Math.min(width, height);
      const strokeWidth = Math.min(border, smallest / 8);
      const space = Math.min(gap, smallest / 30) + strokeWidth / 2;
      return {
        x: x + space,
        y: y + space,
        width: width - 2 * space,
        height: height - 2 * space,
        // Follows the corner of a device placed in the corner of the network
        rx: this.showDevices
          ? radius + padding + border / 2
          : Math.min(10, smallest / 6),
        "stroke-width": strokeWidth,
      };
    },
    deviceShape(ip: string) {
      const { gap, border, padding, radius } = this.spacing;
      const { x, y } = addressToPoint(cidrToBlock(ip).start);
      const box = this.toBox({ x, y, width: 1, height: 1 });
      const space = gap + border + padding;
      return {
        x: box.x + space,
        y: box.y + space,
        width: box.width - 2 * space,
        height: box.height - 2 * space,
        rx: radius,
      };
    },
    // Show the /8 with the most networks
    resetView() {
      const counts = new Map<string, number>();
      for (const { cidr } of this.networks) {
        const range = `${cidr.split(".")[0]}.0.0.0/8`;
        counts.set(range, (counts.get(range) ?? 0) + 1);
      }
      const [range] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? [];
      this.showBlock(range ?? "0.0.0.0/0", 0.95);
    },
    showBlock(cidr: string, fill = 0.6) {
      const { x, y, width, height } = cidrToBlock(cidr);
      this.scale = this.limitScale(
        fill * Math.min(this.free.width / width, this.free.height / height),
      );
      const center = this.freeCenter();
      this.x = x + width / 2 - center.left / this.scale;
      this.y = y + height / 2 - center.top / this.scale;
    },
    limitScale(scale: number) {
      const wholeMap = Math.min(this.width, this.height) / MAP_SIZE;
      return Math.min(MAX_SCALE, Math.max(wholeMap, scale));
    },
    // The address under the given pixel does not move
    zoom(factor: number, left: number, top: number) {
      const scale = this.limitScale(this.scale * factor);
      this.x += left / this.scale - left / scale;
      this.y += top / this.scale - top / scale;
      this.scale = scale;
    },
    zoomCenter(factor: number) {
      const { left, top } = this.freeCenter();
      this.zoom(factor, left, top);
    },
    freeCenter() {
      const { x, y, width, height } = this.free;
      return { left: x + width / 2, top: y + height / 2 };
    },
    position(event: MouseEvent) {
      const { left, top } = (
        this.$refs.map as SVGSVGElement
      ).getBoundingClientRect();
      return { left: event.clientX - left, top: event.clientY - top };
    },
    onWheel(event: WheelEvent) {
      const { left, top } = this.position(event);
      const delta = Math.max(-100, Math.min(100, event.deltaY));
      this.zoom(Math.exp(-delta * 0.004), left, top);
    },
    onPointerDown(event: PointerEvent) {
      (this.$refs.map as SVGSVGElement).setPointerCapture(event.pointerId);
    },
    onPointerMove(event: PointerEvent) {
      if (event.buttons === 1) {
        this.x -= event.movementX / this.scale;
        this.y -= event.movementY / this.scale;
      }

      const { left, top } = this.position(event);
      const x = Math.floor(this.x + left / this.scale);
      const y = Math.floor(this.y + top / this.scale);
      if (x < 0 || y < 0 || x >= MAP_SIZE || y >= MAP_SIZE) {
        this.hovered = null;
        return;
      }

      const address = pointToAddress(x, y);
      const ip = intToIp(address);
      this.hovered = {
        ip,
        isPrivate: isPrivateCIDR(ip),
        network: this.blocks.findLast(
          ({ block }) =>
            address >= block.start && address < block.start + block.size,
        )?.network.name,
        device: this.deviceNames.get(ip),
      };
    },
  },
};
</script>
