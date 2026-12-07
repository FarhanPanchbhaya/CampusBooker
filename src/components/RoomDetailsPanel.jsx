import { useEffect, useRef, useState } from "react";
import { EMAIL_TEMPLATE_URL, buildGoogleMapsUrl, buildPrefilledMailto, getOpenStatus } from "../data";
import {
	AccessibilityIcon,
	CategoryIcon,
	CheckIcon,
	ClockIcon,
	CloseIcon,
	CopyIcon,
	DoorOpenIcon,
	ExternalLinkIcon,
	MailIcon,
	MapPinIcon,
	ShareIcon,
	UsersIcon,
	UtensilsIcon,
} from "./Icons";

export default function RoomDetailsPanel({ space, onClose }) {
	const [copiedField, setCopiedField] = useState(null);
	const [imageFailed, setImageFailed] = useState(false);
	const closeButtonRef = useRef(null);

	useEffect(() => {
		setCopiedField(null);
		setImageFailed(false);
	}, [space?.id]);

	useEffect(() => {
		if (space && closeButtonRef.current) {
			closeButtonRef.current.focus({ preventScroll: true });
		}
	}, [space?.id]);

	if (!space) return null;

	const openStatus = getOpenStatus(space.hours);
	const prefilledMailto = buildPrefilledMailto(space);
	const googleMapsUrl = buildGoogleMapsUrl(space.position, `${space.name}, ${space.building.name}, York University`);
	const showPhoto = Boolean(space.imageUrl) && !imageFailed;
	const channel = space.bookingChannel;
	const primaryLinks = channel?.links?.filter((link) => link.primary) ?? [];
	const secondaryLinks = channel?.links?.filter((link) => !link.primary) ?? [];

	async function handleCopy(text, fieldName) {
		try {
			await navigator.clipboard.writeText(text);
			setCopiedField(fieldName);
			setTimeout(() => {
				setCopiedField((current) => (current === fieldName ? null : current));
			}, 2200);
		} catch {
			// Fallback if clipboard API is unavailable
		}
	}

	function handleCopyShareLink() {
		const url = new URL(window.location.href);
		url.searchParams.set("space", space.id);
		handleCopy(url.toString(), "link");
	}

	return (
		<aside className="details-panel" aria-label={`Details for ${space.name}`}>
			<div className="details-hero" style={{ "--accent-color": space.categoryMeta.color }}>
				{showPhoto ? (
					<div className="details-photo-frame">
						<img
							className="details-photo"
							src={space.imageUrl}
							alt={`${space.name} in ${space.building.name}`}
							loading="eager"
							decoding="async"
							onError={() => setImageFailed(true)}
						/>
						<div className="details-photo-scrim" aria-hidden="true" />
					</div>
				) : (
					<div className="details-banner">
						<div className="details-banner-pattern" aria-hidden="true" />
						<div className="details-banner-glyph" aria-hidden="true">
							<CategoryIcon category={space.category} className="banner-svg" />
						</div>
						<div className="details-banner-meta">
							<span className="banner-building-code">{space.building.code}</span>
							<a
								className="banner-photo-cta"
								href={`mailto:reactivateyork@gmail.com?subject=${encodeURIComponent(`Photo submission: ${space.name} (${space.roomNumber})`)}`}>
								Have a photo of this room? Share it
							</a>
						</div>
					</div>
				)}

				<div className="details-hero-bar">
					<span className="details-category-badge">
						<CategoryIcon category={space.category} className="badge-icon" />
						{space.category}
					</span>
					<button
						ref={closeButtonRef}
						type="button"
						className="details-close-btn"
						onClick={onClose}
						aria-label={`Close ${space.name} details`}>
						<CloseIcon />
					</button>
				</div>
			</div>

			<div className="details-body">
				<div className="details-title-group">
					<p className="details-location">
						<span>{space.building.name}</span>
						<span aria-hidden="true">·</span>
						<span>{space.roomNumber}</span>
					</p>
					<h2>{space.name}</h2>
					<div className="details-status-row">
						<span className={`status-pill ${openStatus.isOpen ? "open" : "closed"}`}>
							<span className="status-dot" aria-hidden="true" />
							{openStatus.label}
						</span>
						{space.walkInAllowed && (
							<span className="status-pill walkin">
								<DoorOpenIcon className="pill-icon" />
								Walk-in friendly
							</span>
						)}
					</div>
				</div>

				<p className="details-description">{space.description}</p>

				<dl className="facts-grid">
					<div className="fact-card">
						<dt>
							<UsersIcon className="fact-icon" />
							Capacity
						</dt>
						<dd>{space.capacityLabel}</dd>
					</div>

					<div className="fact-card">
						<dt>
							<ClockIcon className="fact-icon" />
							Hours
						</dt>
						<dd>{space.hoursLabel}</dd>
					</div>

					<div className="fact-card">
						<dt>
							<UtensilsIcon className="fact-icon" />
							Food Policy
						</dt>
						<dd>{space.foodAllowed ? "Food allowed" : "No food permitted"}</dd>
					</div>

					<div className="fact-card">
						<dt>
							<AccessibilityIcon className="fact-icon" />
							Accessibility
						</dt>
						<dd>{space.accessibility.length > 0 ? space.accessibility.join(", ") : "Not yet verified"}</dd>
					</div>
				</dl>

				<section className="booking-section" aria-labelledby="booking-heading">
					<div className="booking-header">
						<h3 id="booking-heading">How to Book</h3>
						{channel && <span className="booking-channel-tag">{channel.label}</span>}
					</div>

					{channel?.summary && <p className="booking-summary">{channel.summary}</p>}

					{space.bookingNotes.length > 0 && (
						<ul className="booking-notes" role="list">
							{space.bookingNotes.map((note, idx) => (
								<li key={idx}>{note}</li>
							))}
						</ul>
					)}

					<div className="booking-actions">
						{primaryLinks.map((link) => (
							<a key={link.url} className="btn-primary" href={link.url} target="_blank" rel="noopener noreferrer">
								<span>{link.label}</span>
								<ExternalLinkIcon />
							</a>
						))}

						{prefilledMailto && (
							<a className={primaryLinks.length > 0 ? "btn-secondary" : "btn-primary"} href={prefilledMailto}>
								<MailIcon />
								<span>Draft Booking Email</span>
							</a>
						)}
					</div>

					{space.ownerEmail && (
						<div className="contact-row">
							<div className="contact-email-box">
								<span className="contact-label">College contact</span>
								<a href={`mailto:${space.ownerEmail}`} className="contact-email-link">
									{space.ownerEmail}
								</a>
							</div>
							<button
								type="button"
								className="btn-ghost-sm"
								onClick={() => handleCopy(space.ownerEmail, "email")}
								aria-label={`Copy ${space.ownerEmail}`}>
								{copiedField === "email" ? <CheckIcon /> : <CopyIcon />}
								<span>{copiedField === "email" ? "Copied" : "Copy"}</span>
							</button>
						</div>
					)}

					<div className="secondary-links-row">
						{secondaryLinks.map((link) => (
							<a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer" className="text-link">
								<span>{link.label}</span>
								<ExternalLinkIcon />
							</a>
						))}
						{space.ownerEmail && (
							<a href={EMAIL_TEMPLATE_URL} target="_blank" rel="noopener noreferrer" className="text-link">
								<span>Booking Email Template (Doc)</span>
								<ExternalLinkIcon />
							</a>
						)}
					</div>
				</section>

				<div className="details-footer-actions">
					<button type="button" className="btn-utility" onClick={handleCopyShareLink}>
						{copiedField === "link" ? <CheckIcon /> : <ShareIcon />}
						<span>{copiedField === "link" ? "Link copied!" : "Share space"}</span>
					</button>
					<a className="btn-utility" href={googleMapsUrl} target="_blank" rel="noopener noreferrer">
						<MapPinIcon />
						<span>Directions</span>
					</a>
				</div>

				<div className="visually-hidden" aria-live="polite">
					{copiedField === "email" && `Copied ${space.ownerEmail} to clipboard.`}
					{copiedField === "link" && `Copied direct link to ${space.name} to clipboard.`}
				</div>
			</div>
		</aside>
	);
}
