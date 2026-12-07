import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const dataDir = path.join(rootDir, "src", "data");

const VALID_CATEGORIES = new Set(["Common Room", "Lounge", "Study", "Meeting & Event", "Workshop", "Courtyard"]);
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readJson(filename) {
	const filePath = path.join(dataDir, filename);
	return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

const errors = [];
const buildings = readJson("buildings.json");
const bookingConfig = readJson("bookingChannels.json");
const rooms = readJson("rooms.json");

const buildingIds = new Set();
for (const [i, building] of buildings.entries()) {
	if (!building.id || typeof building.id !== "string") {
		errors.push(`buildings.json[${i}]: missing valid string "id"`);
	} else if (buildingIds.has(building.id)) {
		errors.push(`buildings.json[${i}]: duplicate building id "${building.id}"`);
	} else {
		buildingIds.add(building.id);
	}

	if (!Array.isArray(building.center) || building.center.length !== 2) {
		errors.push(`buildings.json[${i}] (${building.id}): invalid "center" coordinates`);
	}
}

const channelIds = new Set(Object.keys(bookingConfig.channels ?? {}));
if (!bookingConfig.emailTemplateUrl || !/^https?:\/\//.test(bookingConfig.emailTemplateUrl)) {
	errors.push("bookingChannels.json: missing valid emailTemplateUrl");
}

const roomIds = new Set();
const seenPositions = new Map();

for (const [i, room] of rooms.entries()) {
	const label = `rooms.json[${i}] (${room.id ?? "no-id"})`;

	if ("_comment" in room) {
		errors.push(`${label}: remove "_comment" placeholder objects from JSON data`);
		continue;
	}

	if (!room.id || typeof room.id !== "string") {
		errors.push(`${label}: missing unique string "id"`);
	} else if (roomIds.has(room.id)) {
		errors.push(`${label}: duplicate room id "${room.id}"`);
	} else {
		roomIds.add(room.id);
	}

	if (!buildingIds.has(room.buildingId)) {
		errors.push(`${label}: unknown buildingId "${room.buildingId}"`);
	}

	if (!VALID_CATEGORIES.has(room.category)) {
		errors.push(`${label}: invalid category "${room.category}"`);
	}

	if (!channelIds.has(room.bookingChannelId)) {
		errors.push(`${label}: unknown bookingChannelId "${room.bookingChannelId}"`);
	}

	if (!Array.isArray(room.position) || room.position.length !== 2 || room.position.some((n) => typeof n !== "number")) {
		errors.push(`${label}: invalid [lat, lng] position`);
	} else {
		const posKey = room.position.map((n) => n.toFixed(6)).join(",");
		if (seenPositions.has(posKey)) {
			errors.push(`${label}: exact same coordinates as "${seenPositions.get(posKey)}" — offset pins slightly so both are clickable`);
		} else {
			seenPositions.set(posKey, room.id);
		}
	}

	if (room.capacity !== null) {
		if (typeof room.capacity !== "object" || typeof room.capacity.min !== "number" || typeof room.capacity.max !== "number" || room.capacity.min > room.capacity.max) {
			errors.push(`${label}: capacity must be null or { min: number, max: number }`);
		}
	}

	if (!room.hours || !TIME_RE.test(room.hours.open) || !TIME_RE.test(room.hours.close)) {
		errors.push(`${label}: hours must use 24-hour HH:MM strings for "open" and "close"`);
	}

	if (room.ownerEmail !== null && !EMAIL_RE.test(room.ownerEmail)) {
		errors.push(`${label}: ownerEmail must be null or a valid email address (got "${room.ownerEmail}")`);
	}

	if (room.imageUrl !== null) {
		if (room.imageUrl.startsWith("/")) {
			const assetPath = path.join(rootDir, "public", room.imageUrl.slice(1));
			if (!fs.existsSync(assetPath)) {
				errors.push(`${label}: local image "${room.imageUrl}" does not exist in public/`);
			}
		} else if (!/^https?:\/\//.test(room.imageUrl)) {
			errors.push(`${label}: imageUrl must be null, a /public path, or an http(s) URL`);
		}
	}
}

if (errors.length > 0) {
	console.error(`Data validation failed with ${errors.length} error(s):\n`);
	for (const err of errors) {
		console.error(`  - ${err}`);
	}
	process.exit(1);
}

console.log(`Validated ${rooms.length} spaces across ${buildings.length} buildings and ${channelIds.size} booking channels.`);
