import { useCallback, useEffect, useMemo, useState } from "react";
import { CATEGORIES, buildings, buildingSpaceCounts, getOpenStatus, spaces } from "./data";
import CampusMap from "./components/CampusMap";
import RoomDetailsPanel from "./components/RoomDetailsPanel";
import { CategoryIcon, CloseIcon, DoorOpenIcon, InfoIcon, MapPinIcon, SearchIcon, UtensilsIcon } from "./components/Icons";
import "leaflet/dist/leaflet.css";

const BRAND_LOGO_PATH = "/logo.png";

function getInitialSelectedSpace() {
	if (typeof window === "undefined") return null;
	const params = new URLSearchParams(window.location.search);
	const spaceId = params.get("space");
	if (!spaceId) return null;
	return spaces.find((s) => s.id === spaceId) ?? null;
}

export default function App() {
	const [selectedSpace, setSelectedSpace] = useState(getInitialSelectedSpace);
	const [hoveredSpaceId, setHoveredSpaceId] = useState(null);
	const [searchText, setSearchText] = useState("");
	const [activeCategory, setActiveCategory] = useState("All");
	const [activeBuildingId, setActiveBuildingId] = useState("ALL");
	const [onlyWalkIn, setOnlyWalkIn] = useState(false);
	const [onlyFoodAllowed, setOnlyFoodAllowed] = useState(false);
	const [onlyOpenNow, setOnlyOpenNow] = useState(false);
	const [sidebarOpen, setSidebarOpen] = useState(true);
	const [mobileView, setMobileView] = useState("map");
	const [logoError, setLogoError] = useState(false);
	const [nowTick, setNowTick] = useState(() => new Date());

	// Refresh live Open/Closed status every minute
	useEffect(() => {
		const interval = setInterval(() => setNowTick(new Date()), 60_000);
		return () => clearInterval(interval);
	}, []);

	// Sync selected space to URL ?space=<id> and document title
	useEffect(() => {
		const url = new URL(window.location.href);
		if (selectedSpace) {
			url.searchParams.set("space", selectedSpace.id);
			document.title = `${selectedSpace.name} | Reactivate York`;
		} else {
			url.searchParams.delete("space");
			document.title = "Reactivate York | Keele Campus Space Finder";
		}
		window.history.replaceState({}, "", url.toString());
	}, [selectedSpace]);

	// Escape closes the details panel
	useEffect(() => {
		const handleKeyDown = (event) => {
			if (event.key === "Escape" && selectedSpace) {
				setSelectedSpace(null);
			}
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [selectedSpace]);

	const openStatusById = useMemo(() => {
		const map = new Map();
		for (const space of spaces) {
			map.set(space.id, getOpenStatus(space.hours, nowTick));
		}
		return map;
	}, [nowTick]);

	// Counts per category across the active building/search/attribute filters (except category itself)
	const baseFilteredSpaces = useMemo(() => {
		const query = searchText.trim().toLowerCase();

		return spaces.filter((space) => {
			if (activeBuildingId !== "ALL" && space.buildingId !== activeBuildingId) return false;
			if (onlyWalkIn && !space.walkInAllowed) return false;
			if (onlyFoodAllowed && !space.foodAllowed) return false;
			if (onlyOpenNow && !openStatusById.get(space.id)?.isOpen) return false;

			if (query) {
				const haystack = [
					space.name,
					space.roomNumber,
					space.building.name,
					space.building.shortName,
					space.category,
					space.description,
					space.bookingChannel?.label ?? "",
				]
					.join(" ")
					.toLowerCase();
				if (!haystack.includes(query)) return false;
			}

			return true;
		});
	}, [activeBuildingId, onlyFoodAllowed, onlyOpenNow, onlyWalkIn, openStatusById, searchText]);

	const categoryCounts = useMemo(() => {
		const counts = { All: baseFilteredSpaces.length };
		for (const category of CATEGORIES) {
			counts[category] = 0;
		}
		for (const space of baseFilteredSpaces) {
			counts[space.category] = (counts[space.category] ?? 0) + 1;
		}
		return counts;
	}, [baseFilteredSpaces]);

	const filteredSpaces = useMemo(() => {
		if (activeCategory === "All") return baseFilteredSpaces;
		return baseFilteredSpaces.filter((space) => space.category === activeCategory);
	}, [activeCategory, baseFilteredSpaces]);

	const hasActiveFilters =
		activeCategory !== "All" || activeBuildingId !== "ALL" || onlyWalkIn || onlyFoodAllowed || onlyOpenNow || searchText.trim().length > 0;

	const filterSignature = `${activeCategory}|${activeBuildingId}|${onlyWalkIn}|${onlyFoodAllowed}|${onlyOpenNow}|${searchText.trim().toLowerCase()}`;

	const handleResetFilters = useCallback(() => {
		setSearchText("");
		setActiveCategory("All");
		setActiveBuildingId("ALL");
		setOnlyWalkIn(false);
		setOnlyFoodAllowed(false);
		setOnlyOpenNow(false);
	}, []);

	const handleSelectSpace = useCallback((space) => {
		setSelectedSpace(space);
		setMobileView("map");
	}, []);

	useEffect(() => {
		if (selectedSpace && !filteredSpaces.some((s) => s.id === selectedSpace.id)) {
			setSelectedSpace(null);
		}
	}, [filteredSpaces, selectedSpace]);

	const activeBuildingCount = useMemo(() => new Set(filteredSpaces.map((s) => s.buildingId)).size, [filteredSpaces]);

	return (
		<div className="app-shell">
			<a href="#space-directory" className="skip-link visually-hidden">
				Skip to bookable spaces
			</a>

			<header className="app-topbar">
				<div className="brand-block">
					<div className="brand-mark" aria-hidden="true">
						{!logoError ? (
							<img src={BRAND_LOGO_PATH} alt="" className="brand-logo" width="28" height="28" onError={() => setLogoError(true)} />
						) : (
							<MapPinIcon />
						)}
					</div>
					<div className="brand-copy">
						<h1>Reactivate York</h1>
						<p>Keele Campus Bookable Spaces</p>
					</div>
				</div>

				<div className="topbar-summary" aria-live="polite">
					<span className="summary-pill">
						<strong>{filteredSpaces.length}</strong> {filteredSpaces.length === 1 ? "space" : "spaces"} across{" "}
						<strong>{activeBuildingCount}</strong> {activeBuildingCount === 1 ? "building" : "buildings"}
					</span>
				</div>

				<div className="topbar-actions">
					<button type="button" className="topbar-info-btn" popovertarget="project-about-popover">
						<InfoIcon />
						<span>About &amp; Suggest</span>
					</button>
				</div>

				<div id="project-about-popover" popover="auto" className="about-popover">
					<div className="about-popover-header">
						<h2>About Reactivate York</h2>
						<button type="button" className="popover-close-btn" popovertarget="project-about-popover" popovertargetaction="hide" aria-label="Close about panel">
							<CloseIcon />
						</button>
					</div>
					<p>
						Reactivate York helps York University students discover and book underused common rooms, study rooms, lounges, workshops, and courtyards across Keele Campus.
					</p>
					<p>
						Know a bookable space we missed, have updated hours, or want to submit a room photo? Reach out at{" "}
						<a href="mailto:reactivateyork@gmail.com">reactivateyork@gmail.com</a> or DM{" "}
						<a href="https://www.instagram.com/reactivateyork/" target="_blank" rel="noopener noreferrer">
							@reactivateyork
						</a>
						.
					</p>
				</div>
			</header>

			<main className={`workspace-layout ${sidebarOpen ? "sidebar-open" : "sidebar-collapsed"} mobile-view-${mobileView}`}>
				<aside id="space-directory" className="spaces-sidebar" aria-label="Bookable campus spaces directory" tabIndex={-1}>
					<div className="sidebar-sticky-controls">
						<div className="sidebar-header-row">
							<h2>Campus Spaces</h2>
							{hasActiveFilters && (
								<button type="button" className="clear-filters-btn" onClick={handleResetFilters}>
									Reset filters
								</button>
							)}
						</div>

						<div className="search-field">
							<label htmlFor="space-search" className="visually-hidden">
								Search spaces by name, building, room number, or type
							</label>
							<SearchIcon className="search-field-icon" />
							<input
								id="space-search"
								type="search"
								placeholder="Search rooms, colleges, or features..."
								value={searchText}
								onChange={(event) => setSearchText(event.target.value)}
							/>
							{searchText && (
								<button type="button" className="search-clear-btn" onClick={() => setSearchText("")} aria-label="Clear search">
									<CloseIcon />
								</button>
							)}
						</div>

						<div className="building-select-row">
							<label htmlFor="building-filter" className="filter-label">
								College / Building
							</label>
							<select
								id="building-filter"
								className="building-select"
								value={activeBuildingId}
								onChange={(event) => setActiveBuildingId(event.target.value)}>
								<option value="ALL">All Campus Buildings ({spaces.length})</option>
								{buildings.map((building) => (
									<option key={building.id} value={building.id}>
										{building.name} ({buildingSpaceCounts[building.id] ?? 0})
									</option>
								))}
							</select>
						</div>

						<div className="category-chips" role="group" aria-label="Filter by space category">
							<button
								type="button"
								className={`filter-chip ${activeCategory === "All" ? "active" : ""}`}
								aria-pressed={activeCategory === "All"}
								onClick={() => setActiveCategory("All")}>
								All <span className="chip-count">{categoryCounts.All}</span>
							</button>
							{CATEGORIES.map((category) => {
								const count = categoryCounts[category] ?? 0;
								const isActive = activeCategory === category;
								return (
									<button
										type="button"
										key={category}
										className={`filter-chip ${isActive ? "active" : ""}`}
										aria-pressed={isActive}
										onClick={() => setActiveCategory(isActive ? "All" : category)}>
										{category} <span className="chip-count">{count}</span>
									</button>
								);
							})}
						</div>

						<div className="attribute-toggles" role="group" aria-label="Quick attribute filters">
							<button
								type="button"
								className={`toggle-pill ${onlyWalkIn ? "active" : ""}`}
								aria-pressed={onlyWalkIn}
								onClick={() => setOnlyWalkIn((v) => !v)}>
								<DoorOpenIcon className="pill-icon" />
								Walk-in OK
							</button>
							<button
								type="button"
								className={`toggle-pill ${onlyFoodAllowed ? "active" : ""}`}
								aria-pressed={onlyFoodAllowed}
								onClick={() => setOnlyFoodAllowed((v) => !v)}>
								<UtensilsIcon className="pill-icon" />
								Food allowed
							</button>
							<button
								type="button"
								className={`toggle-pill ${onlyOpenNow ? "active" : ""}`}
								aria-pressed={onlyOpenNow}
								onClick={() => setOnlyOpenNow((v) => !v)}>
								<span className="open-dot" aria-hidden="true" />
								Open now
							</button>
						</div>
					</div>

					<div className="space-list-scroll">
						{filteredSpaces.length === 0 ? (
							<div className="empty-state">
								<p className="empty-title">No campus spaces match your filters.</p>
								<p className="empty-copy">Try clearing one of your active filters or searching a different college.</p>
								<button type="button" className="btn-secondary" onClick={handleResetFilters}>
									Show all {spaces.length} spaces
								</button>
							</div>
						) : (
							<ul className="space-list" role="list">
								{filteredSpaces.map((space) => {
									const isSelected = selectedSpace?.id === space.id;
									const isHovered = hoveredSpaceId === space.id;
									const openStatus = openStatusById.get(space.id);

									return (
										<li key={space.id}>
											<button
												type="button"
												className={`space-card ${isSelected ? "is-selected" : ""} ${isHovered ? "is-hovered" : ""}`}
												style={{ "--space-accent": space.categoryMeta.color, "--space-soft": space.categoryMeta.softBg }}
												aria-current={isSelected ? "true" : undefined}
												onClick={() => handleSelectSpace(space)}
												onMouseEnter={() => setHoveredSpaceId(space.id)}
												onMouseLeave={() => setHoveredSpaceId(null)}>
												<div className="space-card-icon" aria-hidden="true">
													<CategoryIcon category={space.category} />
												</div>
												<div className="space-card-body">
													<div className="space-card-top">
														<strong>{space.name}</strong>
													</div>
													<span className="space-card-sub">
														{space.building.shortName} · {space.roomNumber}
													</span>
													<div className="space-card-tags">
														{space.capacityShort && <span className="micro-tag">{space.capacityShort}</span>}
														{space.walkInAllowed && <span className="micro-tag walkin">Walk-in</span>}
														{space.foodAllowed && <span className="micro-tag food">Food OK</span>}
														<span className={`micro-tag status ${openStatus?.isOpen ? "open" : "closed"}`}>
															{openStatus?.isOpen ? "Open" : "Closed"}
														</span>
													</div>
												</div>
											</button>
										</li>
									);
								})}
							</ul>
						)}
					</div>
				</aside>

				<div className={`map-region ${selectedSpace ? "has-details-open" : ""}`}>
					<CampusMap
						buildings={buildings}
						filteredSpaces={filteredSpaces}
						selectedSpace={selectedSpace}
						hoveredSpaceId={hoveredSpaceId}
						activeCategory={activeCategory}
						activeBuildingId={activeBuildingId}
						sidebarOpen={sidebarOpen}
						onToggleSidebar={() => setSidebarOpen((open) => !open)}
						onSelectSpace={handleSelectSpace}
						onHoverSpace={setHoveredSpaceId}
						onSelectCategory={setActiveCategory}
						onSelectBuilding={setActiveBuildingId}
						filterSignature={filterSignature}
					/>

					{selectedSpace && (
						<div className="details-drawer-shell">
							<RoomDetailsPanel space={selectedSpace} onClose={() => setSelectedSpace(null)} />
						</div>
					)}
				</div>
			</main>

			{/* Mobile Map / List View Switcher */}
			<nav className="mobile-view-switcher" aria-label="Switch between map and space list">
				<button
					type="button"
					className={mobileView === "map" ? "active" : ""}
					aria-pressed={mobileView === "map"}
					onClick={() => setMobileView("map")}>
					Map View
				</button>
				<button
					type="button"
					className={mobileView === "list" ? "active" : ""}
					aria-pressed={mobileView === "list"}
					onClick={() => setMobileView("list")}>
					List ({filteredSpaces.length})
				</button>
			</nav>
		</div>
	);
}
