// src/components/MemberAvatar.jsx
import React, { useState, useEffect } from 'react';
import { getMemberAvatarSrc } from '../config/memberProfiles';
import './MemberAvatar.css';

/**
 * Frameless animated avatar display for Homepage and KPI cards.
 * Renders a transparent animated WebP when assets are available for the member,
 * or a clean, consistently sized animal badge placeholder until their assets are added.
 */
function MemberAvatar({
  profile,
  stage = 1,
  size = 'kpi', // 'homepage' | 'kpi'
  label,
}) {
  const src = getMemberAvatarSrc(profile, stage);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const altText =
    label || `${profile?.name || 'Member'} ${profile?.animal || ''} avatar`.trim();

  if (src && !hasError) {
    return (
      <div
        className={`member-avatar member-avatar--${size} member-avatar--animated member-avatar--stage-${stage}`}
        aria-label={altText}
      >
        <img
          key={src}
          src={src}
          alt={altText}
          className="member-avatar__img"
          decoding="async"
          draggable={false}
          onError={() => setHasError(true)}
        />
      </div>
    );
  }

  // Consistent-size placeholder for members whose animated avatars will be added later
  return (
    <div
      className={`member-avatar member-avatar--${size} member-avatar--placeholder`}
      role="img"
      aria-label={altText}
    >
      <span className="member-avatar__emblem" aria-hidden="true">
        <span className="member-avatar__emoji">{profile?.emoji || '✨'}</span>
      </span>
      {size === 'kpi' && profile?.animal && (
        <span className="member-avatar__animal-tag">{profile.animal}</span>
      )}
    </div>
  );
}

export default MemberAvatar;
