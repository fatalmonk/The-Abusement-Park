import { describe, expect, it } from 'vitest';
import { renderMotionPlayerCard } from '../../public/scripts/motion-player-card.js';

describe('Motion player contribution labels', () => {
  it('preserves captaincy when projecting an outgoing player', () => {
    const html = renderMotionPlayerCard({
      name: 'Captain', captain: true, projectedOut: true, slot: 1, points: 0, multiplier: 0
    }, {});
    expect(html).toContain('Captain · Projected OUT');
    expect(html).toContain('Projected player contribution');
    expect(html).not.toContain('Reported player points');
  });

  it('preserves vice captaincy and unknown points when projecting an incoming player', () => {
    const html = renderMotionPlayerCard({
      name: 'Vice', viceCaptain: true, projectedIn: true, slot: 12, points: null, multiplier: 1
    }, {});
    expect(html).toContain('Vice captain · Projected IN');
    expect(html).toContain('motion-player-score">—');
  });

  it('keeps a known zero distinct from unknown points', () => {
    const html = renderMotionPlayerCard({ name: 'Player', slot: 1, points: 0, multiplier: 1 }, {});
    expect(html).toContain('motion-player-score">0');
    expect(html).toContain('Reported player points');
  });
});
