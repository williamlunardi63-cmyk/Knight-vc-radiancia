import React from 'react';
import { CharmData } from '../../charms/types';

interface CharmIconProps {
  charm: CharmData;
  size?: number;
  className?: string;
  glow?: boolean;
}

export function CharmIcon({ charm, size = 48, className = '', glow = false }: CharmIconProps) {
  const p = charm.palette;

  // Custom vector drawing for all unique charms
  const renderArt = () => {
    switch (charm.id) {
      case 'compass': // Compass needle on antique casing
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2.5" />
            <circle cx="24" cy="24" r="14" fill="none" stroke={p.primary} strokeWidth="1" strokeDasharray="2 3" opacity="0.6" />
            {/* Compass Needle */}
            <polygon points="24,10 28,24 24,22 20,24" fill="#38bdf8" />
            <polygon points="24,38 28,24 24,26 20,24" fill="#0369a1" />
            <circle cx="24" cy="24" r="3" fill="#f8fafc" />
            <line x1="24" y1="7" x2="24" y2="10" stroke={p.primary} strokeWidth="2" />
            <line x1="24" y1="38" x2="24" y2="41" stroke={p.secondary} strokeWidth="2" />
            <line x1="7" y1="24" x2="10" y2="24" stroke={p.secondary} strokeWidth="2" />
            <line x1="38" y1="24" x2="41" y2="24" stroke={p.secondary} strokeWidth="2" />
          </g>
        );

      case 'gathering_swarm': // Small glowing fireflies / wisps orbiting amber coin
        return (
          <g>
            <circle cx="24" cy="24" r="17" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <circle cx="24" cy="24" r="9" fill="#facc15" stroke="#ca8a04" strokeWidth="1.5" />
            <rect x="22" y="19" width="4" height="10" rx="1.5" fill="#a16207" />
            {/* Swarm spirits */}
            <circle cx="13" cy="16" r="2.5" fill="#fef08a" />
            <path d="M11 16 Q13 13 16 14" stroke="#fef08a" strokeWidth="1" fill="none" />
            <circle cx="34" cy="18" r="2.5" fill="#fef08a" />
            <path d="M37 19 Q34 15 31 17" stroke="#fef08a" strokeWidth="1" fill="none" />
            <circle cx="22" cy="35" r="2.2" fill="#fef08a" />
            <path d="M22 37 Q25 35 23 32" stroke="#fef08a" strokeWidth="1" fill="none" />
          </g>
        );

      case 'stalwart_shell': // Heavy bug carapace shell
        return (
          <g>
            <path d="M24 6 C12 6 8 16 8 32 C8 41 16 43 24 43 C32 43 40 41 40 32 C40 16 36 6 24 6 Z" fill={p.bg} stroke={p.secondary} strokeWidth="2.5" />
            <path d="M14 16 Q24 20 34 16" stroke={p.primary} strokeWidth="2" fill="none" />
            <path d="M11 26 Q24 30 37 26" stroke={p.primary} strokeWidth="2" fill="none" />
            <path d="M13 35 Q24 38 35 35" stroke={p.primary} strokeWidth="2" fill="none" />
            <line x1="24" y1="8" x2="24" y2="41" stroke={p.secondary} strokeWidth="2" />
          </g>
        );

      case 'soul_catcher': // Mask/Urn capturing soul vortex
        return (
          <g>
            <path d="M14 12 C14 8 34 8 34 12 L32 36 C32 42 16 42 16 36 Z" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <circle cx="24" cy="25" r="7" fill="#f8fafc" opacity="0.9" />
            <path d="M24 18 Q27 22 24 26 Q21 30 24 33" stroke="#94a3b8" strokeWidth="1.5" fill="none" />
            {/* Winged brackets */}
            <path d="M14 16 C8 18 8 28 15 30" stroke={p.primary} strokeWidth="2" fill="none" />
            <path d="M34 16 C40 18 40 28 33 30" stroke={p.primary} strokeWidth="2" fill="none" />
          </g>
        );

      case 'shaman_stone': // Shaman runic crystal with purple flares
        return (
          <g>
            <polygon points="24,6 38,18 32,40 16,40 10,18" fill={p.bg} stroke={p.secondary} strokeWidth="2.5" />
            <polygon points="24,11 33,20 29,35 19,35 15,20" fill="#9333ea" opacity="0.6" />
            {/* Mystic Rune Eye */}
            <path d="M18 24 Q24 16 30 24 Q24 32 18 24 Z" fill="#c084fc" stroke="#f3e8ff" strokeWidth="1.5" />
            <circle cx="24" cy="24" r="2.5" fill="#ffffff" />
            <line x1="24" y1="7" x2="24" y2="12" stroke="#e9d5ff" strokeWidth="2" />
          </g>
        );

      case 'soul_eater': // Hungry mask with gaping void jaws
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke="#9333ea" strokeWidth="2.5" />
            <circle cx="24" cy="24" r="11" fill="#f8fafc" />
            {/* Hungry fangs clutching the orb */}
            <polygon points="12,18 20,22 14,26" fill="#2e1065" stroke="#7e22ce" strokeWidth="1" />
            <polygon points="36,18 28,22 34,26" fill="#2e1065" stroke="#7e22ce" strokeWidth="1" />
            <polygon points="24,10 20,18 28,18" fill="#2e1065" stroke="#7e22ce" strokeWidth="1" />
            <polygon points="24,38 20,30 28,30" fill="#2e1065" stroke="#7e22ce" strokeWidth="1" />
            <circle cx="24" cy="24" r="4" fill="#a855f7" />
          </g>
        );

      case 'dashmaster': // Leaning cloaked figure with dash motion trails
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            {/* Speed lines */}
            <line x1="8" y1="16" x2="16" y2="16" stroke={p.primary} strokeWidth="2" strokeLinecap="round" />
            <line x1="6" y1="24" x2="18" y2="24" stroke={p.primary} strokeWidth="2.5" strokeLinecap="round" />
            <line x1="10" y1="32" x2="17" y2="32" stroke={p.primary} strokeWidth="2" strokeLinecap="round" />
            {/* Mask Head & Cloak */}
            <path d="M25 14 C29 14 33 17 33 22 C33 28 27 34 22 35 C20 35 22 28 25 24 C27 21 27 17 25 14 Z" fill="#67e8f9" />
            <circle cx="28" cy="20" r="1.5" fill="#0891b2" />
          </g>
        );

      case 'sprintmaster': // Fleet running sprite
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            {/* Running legs and head */}
            <circle cx="25" cy="14" r="5" fill="#a7f3d0" stroke="#059669" strokeWidth="1.5" />
            <path d="M22 19 L19 28 L11 31" stroke="#a7f3d0" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            <path d="M24 23 L31 29 L37 36" stroke="#a7f3d0" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            <path d="M12 21 Q18 20 22 23" stroke="#34d399" strokeWidth="1.5" fill="none" />
          </g>
        );

      case 'grubsong': // Cute glowing caterpillar grub jar
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            {/* Grub body segments */}
            <circle cx="24" cy="32" r="7" fill="#86efac" stroke="#16a34a" strokeWidth="1.5" />
            <circle cx="24" cy="23" r="6" fill="#bbf7d0" stroke="#16a34a" strokeWidth="1.5" />
            <circle cx="24" cy="15" r="5" fill="#dcfce7" stroke="#16a34a" strokeWidth="1.5" />
            {/* Cute eyes */}
            <circle cx="22" cy="14" r="1.2" fill="#14532d" />
            <circle cx="26" cy="14" r="1.2" fill="#14532d" />
            {/* Little antenna */}
            <line x1="22" y1="11" x2="19" y2="8" stroke="#16a34a" strokeWidth="1.5" />
            <line x1="26" y1="11" x2="29" y2="8" stroke="#16a34a" strokeWidth="1.5" />
          </g>
        );

      case 'grubberfly_elegy': // Radiant golden butterfly wings
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2.5" />
            {/* Upper Wings */}
            <path d="M24 24 C18 10 10 10 9 18 C8 24 16 26 24 24 Z" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.5" />
            <path d="M24 24 C30 10 38 10 39 18 C40 24 32 26 24 24 Z" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.5" />
            {/* Lower Wings */}
            <path d="M24 24 C18 34 11 34 12 28 C13 24 19 25 24 24 Z" fill="#fde047" stroke="#ca8a04" strokeWidth="1.5" />
            <path d="M24 24 C30 34 37 34 36 28 C35 24 29 25 24 24 Z" fill="#fde047" stroke="#ca8a04" strokeWidth="1.5" />
            <line x1="24" y1="12" x2="24" y2="36" stroke="#854d0e" strokeWidth="2" strokeLinecap="round" />
          </g>
        );

      case 'fragile_heart': // Organic cracked heart
      case 'unbreakable_heart':
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2.5" />
            <path d="M24 36 C14 26 10 19 14 13 C18 8 23 11 24 14 C25 11 30 8 34 13 C38 19 34 26 24 36 Z" fill={p.primary} stroke={p.secondary} strokeWidth="2" />
            {charm.id.includes('fragile') ? (
              <path d="M24 15 L22 21 L26 26 L23 32" stroke="#4c0519" strokeWidth="1.5" fill="none" />
            ) : (
              <path d="M24 15 L24 32 M18 22 L30 22" stroke="#fff" strokeWidth="1.5" opacity="0.6" fill="none" />
            )}
          </g>
        );

      case 'fragile_greed': // Coin with talons
      case 'unbreakable_greed':
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2.5" />
            <circle cx="24" cy="24" r="12" fill={p.primary} stroke={p.secondary} strokeWidth="2" />
            <rect x="21" y="18" width="6" height="12" rx="2" fill="#713f12" />
            <polygon points="12,12 16,16 12,20" fill="#ca8a04" />
            <polygon points="36,12 32,16 36,20" fill="#ca8a04" />
            <polygon points="24,38 21,34 27,34" fill="#ca8a04" />
          </g>
        );

      case 'fragile_strength': // Nail enclosed in furious energy
      case 'unbreakable_strength':
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2.5" />
            {/* Aura spikes */}
            <polygon points="24,6 27,14 21,14" fill={p.primary} />
            <polygon points="42,24 34,21 34,27" fill={p.primary} />
            <polygon points="6,24 14,21 14,27" fill={p.primary} />
            {/* Heavy Nail */}
            <polygon points="24,10 27,32 24,36 21,32" fill="#f8fafc" stroke="#450a0a" strokeWidth="1.5" />
            <line x1="24" y1="12" x2="24" y2="34" stroke="#dc2626" strokeWidth="1.5" />
          </g>
        );

      case 'spell_twister': // Spiral vortex channeled around soul sphere
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <circle cx="24" cy="24" r="8" fill="#e2e8f0" />
            <path d="M24 8 A16 16 0 0 1 40 24 A16 16 0 0 1 24 40 A12 12 0 0 1 12 28 A8 8 0 0 1 24 20" fill="none" stroke="#c084fc" strokeWidth="3" strokeLinecap="round" />
            <circle cx="24" cy="24" r="3" fill="#6b21a8" />
          </g>
        );

      case 'quick_slash': // Swift blurred nail with motion streaks
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <polygon points="24,8 27,34 24,38 21,34" fill="#fde047" stroke="#ca8a04" strokeWidth="1.5" />
            <path d="M12 16 Q24 20 36 16" fill="none" stroke="#facc15" strokeWidth="2" strokeDasharray="3 3" />
            <path d="M10 24 Q24 28 38 24" fill="none" stroke="#fef08a" strokeWidth="2" strokeDasharray="2 2" />
          </g>
        );

      case 'steady_body': // Perfectly balanced stone obelisk
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <polygon points="24,9 33,37 15,37" fill="#94a3b8" stroke="#475569" strokeWidth="2" />
            <line x1="24" y1="9" x2="24" y2="37" stroke="#f1f5f9" strokeWidth="1.5" />
            <circle cx="24" cy="23" r="3" fill="#0f172a" />
          </g>
        );

      case 'heavy_blow': // Heavy notched war hammer/nail head
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <rect x="14" y="12" width="20" height="14" rx="3" fill="#cbd5e1" stroke="#334155" strokeWidth="2" />
            <line x1="24" y1="26" x2="24" y2="40" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
            <path d="M14 19 L34 19" stroke="#475569" strokeWidth="2" />
          </g>
        );

      case 'longnail': // Slender elongated nail
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <polygon points="24,6 27,33 24,38 21,33" fill="#e2e8f0" stroke="#1d4ed8" strokeWidth="1.5" />
            <line x1="24" y1="8" x2="24" y2="36" stroke="#3b82f6" strokeWidth="1.5" />
            <rect x="18" y="32" width="12" height="3" rx="1.5" fill="#1e3a8a" />
          </g>
        );

      case 'mark_of_pride': // Grand noble tribal crest
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2.5" />
            {/* Mantis Curved Horns */}
            <path d="M24 37 C14 30 8 18 10 9 C16 11 20 18 24 24 C28 18 32 11 38 9 C40 18 34 30 24 37 Z" fill="#60a5fa" stroke="#1e40af" strokeWidth="2" />
            <polygon points="24,14 27,28 24,33 21,28" fill="#eff6ff" />
          </g>
        );

      case 'fury_of_the_fallen': // Cracked bleeding battle mask
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke="#b91c1c" strokeWidth="2.5" />
            <path d="M14 14 C14 9 34 9 34 14 C34 26 28 36 24 39 C20 36 14 26 14 14 Z" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2" />
            {/* Glowing demonic eye sockets */}
            <ellipse cx="19" cy="20" rx="2.5" ry="4" fill="#450a0a" />
            <ellipse cx="29" cy="20" rx="2.5" ry="4" fill="#450a0a" />
            <line x1="24" y1="12" x2="21" y2="24" stroke="#fee2e2" strokeWidth="1.5" />
          </g>
        );

      case 'thorns_of_agony': // Bramble thorns erupting
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <path d="M10 24 Q24 20 38 24" stroke="#34d399" strokeWidth="3" fill="none" />
            {/* Thorns */}
            <polygon points="16,23 18,14 20,23" fill="#10b981" />
            <polygon points="28,23 30,12 32,23" fill="#10b981" />
            <polygon points="22,25 24,35 26,25" fill="#059669" />
          </g>
        );

      case 'baldur_shell': // Giant curled armadillo bug shell
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <circle cx="24" cy="24" r="14" fill="#71717a" stroke="#3f3f46" strokeWidth="2" />
            <path d="M15 15 C20 18 28 18 33 15" stroke="#d4d4d8" strokeWidth="2" fill="none" />
            <path d="M13 24 C20 28 28 28 35 24" stroke="#d4d4d8" strokeWidth="2" fill="none" />
            <path d="M16 33 C21 30 27 30 32 33" stroke="#d4d4d8" strokeWidth="2" fill="none" />
          </g>
        );

      case 'flukenest': // Wriggling larvae cluster
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <ellipse cx="20" cy="18" rx="6" ry="4" fill="#fb923c" stroke="#9a3412" strokeWidth="1.5" transform="rotate(-20 20 18)" />
            <ellipse cx="28" cy="22" rx="7" ry="4" fill="#f97316" stroke="#9a3412" strokeWidth="1.5" transform="rotate(30 28 22)" />
            <ellipse cx="19" cy="30" rx="6" ry="4" fill="#ea580c" stroke="#9a3412" strokeWidth="1.5" transform="rotate(10 19 30)" />
          </g>
        );

      case 'defenders_crest': // Heroic dung defender sigil
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <polygon points="24,9 35,17 31,34 17,34 13,17" fill="#ca8a04" stroke="#713f12" strokeWidth="2" />
            <circle cx="24" cy="22" r="5" fill="#fef08a" />
            {/* Odor fumes */}
            <path d="M10 10 Q14 6 18 10" stroke="#ca8a04" strokeWidth="1.5" fill="none" />
            <path d="M30 10 Q34 6 38 10" stroke="#ca8a04" strokeWidth="1.5" fill="none" />
          </g>
        );

      case 'glowing_womb': // Glowing incubation egg with hatchling
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <path d="M24 10 C16 10 12 18 12 28 C12 36 17 38 24 38 C31 38 36 36 36 28 C36 18 32 10 24 10 Z" fill="#fef08a" stroke="#ca8a04" strokeWidth="2" />
            <circle cx="24" cy="25" r="5" fill="#eab308" />
            <circle cx="22" cy="24" r="1.5" fill="#713f12" />
            <circle cx="26" cy="24" r="1.5" fill="#713f12" />
          </g>
        );

      case 'quick_focus': // Concentrated mask with bright focus lens
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <path d="M15 14 C15 9 33 9 33 14 C33 26 27 36 24 38 C21 36 15 26 15 14 Z" fill="#f8fafc" stroke="#475569" strokeWidth="2" />
            {/* Speed focus sparks */}
            <circle cx="24" cy="22" r="4" fill="#38bdf8" />
            <line x1="24" y1="12" x2="24" y2="16" stroke="#38bdf8" strokeWidth="2" />
            <line x1="24" y1="28" x2="24" y2="32" stroke="#38bdf8" strokeWidth="2" />
          </g>
        );

      case 'deep_focus': // Deep meditative mask with deep blue soul
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2.5" />
            <path d="M13 13 C13 8 35 8 35 13 C35 27 28 37 24 40 C20 37 13 27 13 13 Z" fill="#0284c7" stroke="#082f49" strokeWidth="2" />
            <circle cx="24" cy="23" r="6" fill="#38bdf8" />
            <circle cx="24" cy="23" r="3" fill="#ffffff" />
          </g>
        );

      case 'lifeblood_heart': // Bright glowing blue lifeblood droplet
      case 'lifeblood_core':
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2.5" />
            <path d="M24 8 C16 16 12 24 12 30 C12 36 17 40 24 40 C31 40 36 36 36 30 C36 24 32 16 24 8 Z" fill="#3b82f6" stroke="#1d4ed8" strokeWidth="2" />
            <circle cx="21" cy="26" r="3" fill="#93c5fd" />
            <circle cx="26" cy="32" r="1.5" fill="#dbeafe" />
          </g>
        );

      case 'jonis_blessing': // Ancient Joni shell with celestial blessing
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2.5" />
            <path d="M24 7 C14 7 8 18 8 28 C8 38 18 41 24 41 C30 41 40 38 40 28 C40 18 34 7 24 7 Z" fill="#1e3a8a" stroke="#3b82f6" strokeWidth="2" />
            {/* Joni eye halo */}
            <circle cx="24" cy="24" r="8" fill="#60a5fa" />
            <circle cx="24" cy="24" r="4" fill="#ffffff" />
          </g>
        );

      case 'hiveblood': // Golden honeycomb prism
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2.5" />
            {/* Hexagons */}
            <polygon points="24,10 30,13 30,20 24,23 18,20 18,13" fill="#f59e0b" stroke="#78350f" strokeWidth="1.5" />
            <polygon points="18,22 24,25 24,32 18,35 12,32 12,25" fill="#d97706" stroke="#78350f" strokeWidth="1.5" />
            <polygon points="30,22 36,25 36,32 30,35 24,32 24,25" fill="#fbbf24" stroke="#78350f" strokeWidth="1.5" />
          </g>
        );

      case 'dream_wielder': // Dream nail eye with violet haze
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <path d="M10 24 Q24 12 38 24 Q24 36 10 24 Z" fill="#c026d3" stroke="#f5d0fe" strokeWidth="2" />
            <circle cx="24" cy="24" r="4" fill="#ffffff" />
            <polygon points="24,6 26,10 24,12 22,10" fill="#f0abfc" />
          </g>
        );

      case 'dreamshield': // Spinning magical aegis with flower shields
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <circle cx="24" cy="24" r="13" fill="none" stroke="#f472b6" strokeWidth="2" strokeDasharray="5 3" />
            <polygon points="24,11 28,19 20,19" fill="#f43f5e" />
            <polygon points="37,24 29,28 29,20" fill="#f43f5e" />
            <polygon points="24,37 20,29 28,29" fill="#f43f5e" />
            <polygon points="11,24 19,20 19,28" fill="#f43f5e" />
            <circle cx="24" cy="24" r="3.5" fill="#ffffff" />
          </g>
        );

      case 'grimmchild': // Scarlet bat/demon insect familiar
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke="#9f1239" strokeWidth="2.5" />
            {/* Horns / Bat ears */}
            <path d="M16 22 L12 10 L20 16 Z" fill="#e11d48" />
            <path d="M32 22 L36 10 L28 16 Z" fill="#e11d48" />
            <path d="M16 16 C16 12 32 12 32 16 C32 26 24 36 24 36 C24 36 16 26 16 16 Z" fill="#f43f5e" stroke="#881337" strokeWidth="1.5" />
            {/* Scarlet glowing eyes */}
            <ellipse cx="20" cy="22" rx="2" ry="3" fill="#ffffff" />
            <ellipse cx="28" cy="22" rx="2" ry="3" fill="#ffffff" />
          </g>
        );

      case 'carefree_melody': // Harmonic musical note surrounded by good fortune sparkles
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <circle cx="18" cy="30" r="4.5" fill="#a78bfa" stroke="#4c1d95" strokeWidth="1.5" />
            <rect x="21" y="14" width="3" height="16" fill="#a78bfa" />
            <path d="M21 14 C27 10 32 14 34 18" stroke="#a78bfa" strokeWidth="3" fill="none" strokeLinecap="round" />
            <polygon points="32,26 34,29 37,29 35,31 36,34 33,32 30,34 31,31 29,29 32,29" fill="#fef08a" />
          </g>
        );

      case 'weaversong': // Nimble weaver spider with 6 eyes
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            {/* Spider legs */}
            <path d="M18 20 Q10 14 6 18" stroke="#94a3b8" strokeWidth="2" fill="none" />
            <path d="M18 24 Q8 24 6 28" stroke="#94a3b8" strokeWidth="2" fill="none" />
            <path d="M18 28 Q10 34 8 36" stroke="#94a3b8" strokeWidth="2" fill="none" />
            <path d="M30 20 Q38 14 42 18" stroke="#94a3b8" strokeWidth="2" fill="none" />
            <path d="M30 24 Q40 24 42 28" stroke="#94a3b8" strokeWidth="2" fill="none" />
            <path d="M30 28 Q38 34 40 36" stroke="#94a3b8" strokeWidth="2" fill="none" />
            {/* Body */}
            <circle cx="24" cy="24" r="7" fill="#334155" stroke="#0f172a" strokeWidth="1.5" />
            <circle cx="22" cy="22" r="1" fill="#f8fafc" />
            <circle cx="26" cy="22" r="1" fill="#f8fafc" />
            <circle cx="24" cy="25" r="1" fill="#f8fafc" />
          </g>
        );

      case 'nailmasters_glory': // Grand golden crossed master blades
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2.5" />
            <line x1="12" y1="12" x2="36" y2="36" stroke="#fef08a" strokeWidth="3" strokeLinecap="round" />
            <line x1="36" y1="12" x2="12" y2="36" stroke="#fef08a" strokeWidth="3" strokeLinecap="round" />
            <circle cx="24" cy="24" r="5" fill="#ca8a04" stroke="#fde047" strokeWidth="1.5" />
          </g>
        );

      case 'kingsoul': // Royal split pale palace emblem
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke="#94a3b8" strokeWidth="2" />
            {/* Left Crown Half */}
            <path d="M22 10 L14 16 L17 32 L22 36 Z" fill="#f8fafc" stroke="#64748b" strokeWidth="1.5" />
            {/* Right Crown Half */}
            <path d="M26 10 L34 16 L31 32 L26 36 Z" fill="#f8fafc" stroke="#64748b" strokeWidth="1.5" />
            <circle cx="24" cy="23" r="3" fill="#ffffff" />
          </g>
        );

      case 'void_heart': // Void Tendrils and pitch black heart
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill="#020617" stroke="#3b0764" strokeWidth="2.5" />
            {/* Void tendrils */}
            <path d="M24 8 Q16 16 12 28 Q18 36 24 38 Q30 36 36 28 Q32 16 24 8 Z" fill="#09090b" stroke="#7e22ce" strokeWidth="2" />
            <circle cx="24" cy="23" r="5" fill="#000000" />
            <circle cx="24" cy="23" r="2" fill="#c084fc" />
          </g>
        );

      case 'spore_shroom': // Toxic mushroom cap
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <path d="M12 24 C12 14 36 14 36 24 Z" fill="#a3e635" stroke="#4d7c0f" strokeWidth="2" />
            <rect x="21" y="24" width="6" height="11" rx="2" fill="#ecfccb" stroke="#4d7c0f" strokeWidth="1.5" />
            <circle cx="18" cy="20" r="2" fill="#4d7c0f" />
            <circle cx="28" cy="19" r="2" fill="#4d7c0f" />
          </g>
        );

      case 'sharp_shadow': // Shadow blade dash slice
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke="#581c87" strokeWidth="2.5" />
            <path d="M8 24 L24 10 L40 24 L24 38 Z" fill="#1e1b4b" stroke="#a855f7" strokeWidth="2" />
            <line x1="8" y1="24" x2="40" y2="24" stroke="#c084fc" strokeWidth="2" strokeLinecap="round" />
            <circle cx="24" cy="24" r="3" fill="#ffffff" />
          </g>
        );

      case 'master_of_attacks': // Crossed golden nails with continuous swirling slash arcs
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2.5" />
            {/* Spinning blade arcs */}
            <circle cx="24" cy="24" r="13" fill="none" stroke={p.primary} strokeWidth="1.5" strokeDasharray="6 4" />
            {/* Crossed martial swords */}
            <line x1="12" y1="12" x2="36" y2="36" stroke="#fef08a" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="36" y1="12" x2="12" y2="36" stroke="#fef08a" strokeWidth="2.5" strokeLinecap="round" />
            {/* Hilts and central seal */}
            <circle cx="24" cy="24" r="4.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />
            <polygon points="24,7 27,11 21,11" fill="#fef08a" />
            <polygon points="24,41 27,37 21,37" fill="#fef08a" />
          </g>
        );

      default:
        return (
          <g>
            <circle cx="24" cy="24" r="18" fill={p.bg} stroke={p.secondary} strokeWidth="2" />
            <circle cx="24" cy="24" r="8" fill={p.primary} />
          </g>
        );
    }
  };

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative flex items-center justify-center select-none ${className}`}
    >
      <svg
        viewBox="0 0 48 48"
        width={size}
        height={size}
        className={`w-full h-full transition-transform duration-300 ${
          glow 
            ? 'scale-110 drop-shadow-[0_0_8px_rgba(125,211,252,0.6)]' 
            : 'drop-shadow-[0_4px_6px_rgba(0,0,0,0.8)]'
        }`}
      >
        <defs>
          <filter id={`glow-${charm.id}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>
        {/* Adds a very subtle glossy overlay to all charms automatically */}
        <g>
          {renderArt()}
          <path d="M 12 12 Q 24 6 36 12 Q 30 20 12 20 Z" fill="rgba(255,255,255,0.1)" />
        </g>
      </svg>
    </div>
  );
}
