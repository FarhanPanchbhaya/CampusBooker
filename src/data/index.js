import buildingsData from "./buildings.json";
import bookingConfig from "./bookingChannels.json";
import roomsData from "./rooms.json";

export const CATEGORY_META = {
	"Common Room": {
		color: "#c8102e",
		softBg: "#fdecee",
		ink: "#8f0b21",
		shortLabel: "Common",
	},
	Lounge: {
		color: "#9f1239",
		softBg: "#fce7f0",
		ink: "#7a0e2c",
		shortLabel: "Lounge",
	},
	Study: {
		color: "#1d4ed8",
		softBg: "#e8f0fe",
		ink: "#1e3a8a",
		shortLabel: "Study",
	},
	"Meeting & Event": {
		color: "#b45309",
		softBg: "#fef3c7",
		ink: "#78350f",
		shortLabel: "Events",
	},
	Workshop: {
		color: "#0f766e",
		softBg: "#e6f7f5",
		ink: "#115e59",
		shortLabel: "Workshop",
	},
	Courtyard: {
		color: "#15803d",
		softBg: "#e8f7ed",
		ink: "#166534",
		shortLabel: "Outdoor",
	},
};

export const CATEGORIES = Object.keys(CATEGORY_META);

export const EMAIL_TEMPLATE_URL = bookingConfig.emailTemplateUrl;

const buildingsById = new Map(buildingsData.map((building) => [building.id, building]));

export function formatTime12h(time24) {
	if (!time24) return "";
	const [rawHour, rawMinute] = time24.split(":").map(Number);
	const period = rawHour >= 12 ? "PM" : "AM";
	const hour12 = rawHour % 12 === 0 ? 12 : rawHour % 12;
	return `${hour12}:${String(rawMinute).padStart(2, "0")} ${period}`;
}

export function formatHours(hours) {
	if (!hours?.open || !hours?.close) return "Hours not listed";
	const range = `${formatTime12h(hours.open)} – ${formatTime12h(hours.close)}`;
	return hours.limit ? `${range} (${hours.limit})` : range;
}

export function formatCapacity(capacity) {
	if (!capacity) return "Capacity varies";
	if (capacity.min === capacity.max) return `${capacity.min} people`;
	return `${capacity.min}–${capacity.max} people`;
}

export function formatCapacityShort(capacity) {
	if (!capacity) return null;
	if (capacity.min === capacity.max) return `Up to ${capacity.min}`;
	return `${capacity.min}–${capacity.max}`;
}

/**
 * Evaluates whether a space is currently open in York University's local timezone (America/Toronto).
 */
export function getOpenStatus(hours, now = new Date()) {
	if (!hours?.open || !hours?.close) {
		return { isOpen: null, label: "Hours vary" };
	}

	const parts = new Intl.DateTimeFormat("en-CA", {
		timeZone: "America/Toronto",
		hour: "2-digit",
		minute: "2-digit",
		hour12: false,
	}).formatToParts(now);

	const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
	const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
	const currentMinutes = (hour === 24 ? 0 : hour) * 60 + minute;

	const [openH, openM] = hours.open.split(":").map(Number);
	const [closeH, closeM] = hours.close.split(":").map(Number);
	const openMinutes = openH * 60 + openM;
	const closeMinutes = closeH * 60 + closeM;

	const isOpen = currentMinutes >= openMinutes && currentMinutes < closeMinutes;
	if (isOpen) {
		return { isOpen: true, label: `Open until ${formatTime12h(hours.close)}` };
	}

	return { isOpen: false, label: `Opens ${formatTime12h(hours.open)}` };
}

export function buildPrefilledMailto(space) {
	if (!space.ownerEmail) return null;
	const subject = `Space Booking Inquiry: ${space.name} (${space.roomNumber})`;
	const body = [
		"Hello,",
		"",
		`I would like to inquire about booking ${space.name} (${space.roomNumber}, ${space.building.name}).`,
		"",
		"Preferred Date:",
		"Preferred Time:",
		"Expected Attendance:",
		"Event / Activity Summary:",
		"Student / Organization Name:",
		"",
		"Thank you!",
	].join("\n");

	return `mailto:${space.ownerEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function buildGoogleMapsUrl(position, label) {
	const [lat, lng] = position;
	return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}&query_place_id=&q=${encodeURIComponent(label)}`;
}

export const buildings = buildingsData.filter((building) => building.allowed);

export const spaces = roomsData
	.filter((room) => buildingsById.get(room.buildingId)?.allowed)
	.map((room) => {
		const building = buildingsById.get(room.buildingId);
		const channel = bookingConfig.channels[room.bookingChannelId] ?? null;
		const categoryMeta = CATEGORY_META[room.category] ?? CATEGORY_META["Common Room"];

		return {
			...room,
			building,
			bookingChannel: channel,
			categoryMeta,
			capacityLabel: formatCapacity(room.capacity),
			capacityShort: formatCapacityShort(room.capacity),
			hoursLabel: formatHours(room.hours),
		};
	});

export const buildingSpaceCounts = buildings.reduce((acc, building) => {
	acc[building.id] = spaces.filter((space) => space.buildingId === building.id).length;
	return acc;
}, {});
