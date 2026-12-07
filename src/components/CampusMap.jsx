import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, Marker, TileLayer, Tooltip, ZoomControl, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { CATEGORIES, CATEGORY_META } from "../data";
import { CATEGORY_SVG_PATHS, CompassIcon, LayersIcon, SidebarToggleIcon } from "./Icons";

const YORK_CAMPUS_CENTER = [43.7736, -79.5056];
const YORK_CAMPUS_BOUNDS = [
	[43.7652, -79.5162],
	[43.7828, -79.4888],
];

const TILE_LAYERS = {
	campus: {
		id: "campus",
		label: "Campus",
		url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
		attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
		toneClass: "",
	},
	muted: {
		id: "muted",
		label: "Clean",
		url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
		attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
		toneClass: "map-tone-muted",
	},
	satellite: {
		id: "satellite",
		label: "Satellite",
		url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
		attribution: "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics",
		toneClass: "",
	},
};

function createSpaceIcon(category, { isSelected, isHovered }) {
	const meta = CATEGORY_META[category] ?? CATEGORY_META["Common Room"];
	const svgPath = CATEGORY_SVG_PATHS[category] ?? CATEGORY_SVG_PATHS["Common Room"];
	const stateClass = isSelected ? "is-selected" : isHovered ? "is-hovered" : "";
	const size = isSelected ? 40 : isHovered ? 36 : 32;

	return L.divIcon({
		className: `space-pin-wrapper ${stateClass}`,
		html: `
			<div class="space-pin" style="--pin-color: ${meta.color};">
				<span class="space-pin-pulse"></span>
				<span class="space-pin-badge">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svgPath}</svg>
				</span>
			</div>
		`,
		iconSize: [size, size],
		iconAnchor: [size / 2, size / 2],
	});
}

function createBuildingHubIcon(building, count, isActive) {
	const placement = building.hubPlacement ?? "top";
	return L.divIcon({
		className: `building-hub-wrapper placement-${placement} ${isActive ? "is-active" : ""}`,
		html: `
			<div class="building-hub-pill">
				<span class="building-hub-name">${building.shortName}</span>
				<span class="building-hub-count">${count}</span>
			</div>
		`,
		iconSize: [0, 0],
		iconAnchor: [0, 0],
	});
}

function MapEventBridge({ onZoomChange, onBackgroundClick }) {
	const map = useMapEvents({
		zoomend: () => onZoomChange(map.getZoom()),
		click: () => onBackgroundClick(),
	});

	useEffect(() => {
		onZoomChange(map.getZoom());
	}, [map, onZoomChange]);

	return null;
}

function MapResizeObserver({ sidebarOpen }) {
	const map = useMap();

	useEffect(() => {
		const timer = setTimeout(() => {
			map.invalidateSize({ animate: true });
		}, 240);
		return () => clearTimeout(timer);
	}, [map, sidebarOpen]);

	return null;
}

function MapCameraController({ filteredSpaces, selectedSpace, filterSignature, resetTrigger, focusBuilding, onBuildingFocused }) {
	const map = useMap();
	const prevFilterSignature = useRef(null);
	const prevResetTrigger = useRef(resetTrigger);
	const selectedIdRef = useRef(null);

	// 1. Fit bounds when filters change or on initial mount (only if no deep-linked space is selected)
	useEffect(() => {
		if (prevFilterSignature.current === filterSignature) return;
		const isInitial = prevFilterSignature.current === null;
		prevFilterSignature.current = filterSignature;

		if (isInitial && selectedSpace) return;

		if (!filteredSpaces.length) {
			map.flyTo(YORK_CAMPUS_CENTER, 16, { duration: 0.45 });
			return;
		}

		const bounds = L.latLngBounds(filteredSpaces.map((space) => space.position));
		map.fitBounds(bounds, {
			paddingTopLeft: [48, 56],
			paddingBottomRight: [48, 64],
			maxZoom: 17,
			animate: !isInitial,
		});
	}, [filterSignature, filteredSpaces, map, selectedSpace]);

	// 2. Fly to explicitly selected space (offsetting cleanly for desktop details drawer)
	useEffect(() => {
		if (!selectedSpace) {
			selectedIdRef.current = null;
			return;
		}
		if (selectedIdRef.current === selectedSpace.id) return;
		selectedIdRef.current = selectedSpace.id;

		const targetZoom = Math.max(map.getZoom(), 18);
		const sourcePoint = map.project(selectedSpace.position, targetZoom);
		const drawerOffset = window.innerWidth > 980 ? 190 : 0;
		const adjustedCenter = map.unproject(L.point(sourcePoint.x + drawerOffset, sourcePoint.y), targetZoom);

		map.flyTo(adjustedCenter, targetZoom, { duration: 0.5 });
	}, [map, selectedSpace]);

	// 3. Fly to a clicked college/building hub
	useEffect(() => {
		if (!focusBuilding) return;
		const buildingSpaces = filteredSpaces.filter((s) => s.buildingId === focusBuilding.id);
		if (buildingSpaces.length > 1) {
			const bounds = L.latLngBounds(buildingSpaces.map((s) => s.position));
			map.fitBounds(bounds, {
				padding: [90, 90],
				maxZoom: 18,
				animate: true,
			});
		} else {
			map.flyTo(focusBuilding.center, 18, { duration: 0.5 });
		}
		onBuildingFocused();
	}, [filteredSpaces, focusBuilding, map, onBuildingFocused]);

	// 4. Explicit reset campus view button
	useEffect(() => {
		if (prevResetTrigger.current === resetTrigger) return;
		prevResetTrigger.current = resetTrigger;

		if (!filteredSpaces.length) {
			map.flyTo(YORK_CAMPUS_CENTER, 16, { duration: 0.45 });
			return;
		}

		const bounds = L.latLngBounds(filteredSpaces.map((space) => space.position));
		map.fitBounds(bounds, {
			paddingTopLeft: [48, 56],
			paddingBottomRight: [48, 64],
			maxZoom: 17,
			animate: true,
		});
	}, [filteredSpaces, map, resetTrigger]);

	return null;
}

export default function CampusMap({
	buildings,
	filteredSpaces,
	selectedSpace,
	hoveredSpaceId,
	activeCategory,
	activeBuildingId,
	sidebarOpen,
	onToggleSidebar,
	onSelectSpace,
	onHoverSpace,
	onSelectCategory,
	onSelectBuilding,
	filterSignature,
}) {
	const [tileKey, setTileKey] = useState("campus");
	const [zoomLevel, setZoomLevel] = useState(16);
	const [resetTrigger, setResetTrigger] = useState(0);
	const [focusBuilding, setFocusBuilding] = useState(null);

	const activeTile = TILE_LAYERS[tileKey];

	// Count currently visible spaces per building for the zoom-out hub badges
	const visibleCountsByBuilding = useMemo(() => {
		const counts = new Map();
		for (const space of filteredSpaces) {
			counts.set(space.buildingId, (counts.get(space.buildingId) ?? 0) + 1);
		}
		return counts;
	}, [filteredSpaces]);

	const activeBuildingsOnMap = useMemo(
		() => buildings.filter((building) => (visibleCountsByBuilding.get(building.id) ?? 0) > 0),
		[buildings, visibleCountsByBuilding],
	);

	// Show clickable college hub pills when zoomed out (<= 16) so clusters are super readable,
	// while still keeping individual pins clickable at all zoom levels (or hub clicks zoom right in).
	const showBuildingHubs = zoomLevel <= 16;

	return (
		<section className="map-stage" aria-label="Interactive Keele Campus map">
			<MapContainer
				center={YORK_CAMPUS_CENTER}
				zoom={16}
				minZoom={15}
				maxZoom={19}
				maxBounds={YORK_CAMPUS_BOUNDS}
				maxBoundsViscosity={0.9}
				scrollWheelZoom
				zoomControl={false}
				className={`map-canvas ${activeTile.toneClass}`}>
				<TileLayer key={activeTile.id} attribution={activeTile.attribution} url={activeTile.url} maxZoom={19} />
				<ZoomControl position="bottomright" />

				<MapEventBridge onZoomChange={setZoomLevel} onBackgroundClick={() => {}} />
				<MapResizeObserver sidebarOpen={sidebarOpen} />
				<MapCameraController
					filteredSpaces={filteredSpaces}
					selectedSpace={selectedSpace}
					filterSignature={filterSignature}
					resetTrigger={resetTrigger}
					focusBuilding={focusBuilding}
					onBuildingFocused={() => setFocusBuilding(null)}
				/>

				{filteredSpaces.map((space) => {
					const isSelected = selectedSpace?.id === space.id;
					const isHovered = hoveredSpaceId === space.id;
					const icon = createSpaceIcon(space.category, { isSelected, isHovered });

					return (
						<Marker
							key={space.id}
							position={space.position}
							icon={icon}
							zIndexOffset={isSelected ? 1200 : isHovered ? 900 : 200}
							eventHandlers={{
								click: (e) => {
									L.DomEvent.stopPropagation(e);
									onSelectSpace(space);
								},
								mouseover: () => onHoverSpace(space.id),
								mouseout: () => onHoverSpace(null),
							}}>
							<Tooltip direction="top" offset={[0, -18]} className="space-tooltip">
								<div className="space-tooltip-inner">
									<strong>{space.name}</strong>
									<span>
										{space.building.shortName} · {space.roomNumber}
										{space.capacityShort ? ` · ${space.capacityShort}` : ""}
									</span>
								</div>
							</Tooltip>
						</Marker>
					);
				})}

				{showBuildingHubs &&
					activeBuildingsOnMap.map((building) => {
						const count = visibleCountsByBuilding.get(building.id) ?? 0;
						const isActive = activeBuildingId === building.id;
						return (
							<Marker
								key={`hub-${building.id}`}
								position={building.center}
								icon={createBuildingHubIcon(building, count, isActive)}
								zIndexOffset={isActive ? 750 : 600}
								eventHandlers={{
									click: (e) => {
										L.DomEvent.stopPropagation(e);
										const spacesInBuilding = filteredSpaces.filter((s) => s.buildingId === building.id);
										if (spacesInBuilding.length === 1) {
											onSelectSpace(spacesInBuilding[0]);
											return;
										}
										setFocusBuilding(building);
										if (activeBuildingId !== building.id) {
											onSelectBuilding(building.id);
										}
									},
								}}
							/>
						);
					})}
			</MapContainer>

			{/* Top-left floating map toolbar */}
			<div className="map-controls-top">
				<button
					type="button"
					className="map-control-btn sidebar-toggle-btn"
					onClick={onToggleSidebar}
					aria-expanded={sidebarOpen}
					aria-label={sidebarOpen ? "Collapse space directory" : "Expand space directory"}>
					<SidebarToggleIcon collapsed={!sidebarOpen} />
					<span>{sidebarOpen ? "Hide list" : `Show spaces (${filteredSpaces.length})`}</span>
				</button>

				<button
					type="button"
					className="map-control-btn"
					onClick={() => {
						if (activeBuildingId !== "ALL") {
							onSelectBuilding("ALL");
						}
						setResetTrigger((n) => n + 1);
					}}
					title="Fit all visible campus spaces">
					<CompassIcon />
					<span>Campus view</span>
				</button>

				<div className="map-style-switcher" role="group" aria-label="Map style">
					<LayersIcon className="ui-icon map-style-icon" />
					{Object.values(TILE_LAYERS).map((layer) => (
						<button
							type="button"
							key={layer.id}
							className={`map-style-btn ${tileKey === layer.id ? "active" : ""}`}
							aria-pressed={tileKey === layer.id}
							onClick={() => setTileKey(layer.id)}>
							{layer.label}
						</button>
					))}
				</div>
			</div>

			{/* Bottom-left interactive category legend */}
			<div className="map-legend" role="region" aria-label="Map category legend">
				{CATEGORIES.map((category) => {
					const meta = CATEGORY_META[category];
					const isActive = activeCategory === category;
					return (
						<button
							type="button"
							key={category}
							className={`legend-item ${isActive ? "active" : ""}`}
							aria-pressed={isActive}
							onClick={() => onSelectCategory(isActive ? "All" : category)}>
							<span className="legend-dot" style={{ backgroundColor: meta.color }} aria-hidden="true" />
							<span>{meta.shortLabel}</span>
						</button>
					);
				})}
			</div>
		</section>
	);
}
