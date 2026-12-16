// Sync warnings on Today and in Settings (the sentences come from
// sync.syncNotices), each with the button that deals with it: Sync now, Keep
// them / Remove here too (many notes gone from the GitHub copy at once), Open
// sealed notes (a sealed note changed on two devices), or Open Settings.

import { html, raw, toast, plainError } from '../util.js';
import { icons } from '../icons.js';
import { confirmSheet } from '../ui.js';
import { syncNotices, syncNow, keepRemovals, applyRemovals } from '../sync.js';

function buttons(x, settingsLink) {
  if (x.act === 'sync') return html`<button type="button" class="btn btn-sm" data-notice="sync">Sync now</button>`;
  if (x.act === 'removals') return html`<button type="button" class="btn btn-sm btn-primary" data-notice="keep">Keep them</button><button type="button" class="btn btn-sm" data-notice="remove">Remove here too</button>`;
  if (x.act === 'sealed') return html`<button type="button" class="btn btn-sm" data-notice="sealed">Open sealed notes</button>`;
  return settingsLink ? html`<a class="btn btn-sm" href="#/settings">Open Settings</a>` : '';
}

export function noticesHtml({ settingsLink = true } = {}) {
  return syncNotices().map((x) => html`<div class="notice warn" data-kind="${x.kind}">${raw(icons.cloudErr({ size: 18 }))}<span>${x.text}</span>${buttons(x, settingsLink)}</div>`).join('');
}

export function wireNotices(box, { ctx, redraw }) {
  box.querySelectorAll('[data-notice]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try {
      const what = b.dataset.notice;
      if (what === 'sync') await syncNow();
      else if (what === 'keep') { await keepRemovals(); toast('Kept. They’re going back to your GitHub copy.'); }
      else if (what === 'remove') {
        const ok = await confirmSheet({ title: 'Remove them here too?', body: 'They’re already gone from your GitHub copy, so they’ll be gone from every device. Only the copy\'s history on GitHub would still have them.', confirm: 'Remove here too', danger: true });
        if (ok) { await applyRemovals(); toast('Removed from this device'); }
      } else if (what === 'sealed') { if (await ctx.unlockSealed()) await syncNow(); }
    } catch (e) { toast(plainError(e, 'That didn’t work. Try again.')); }
    redraw();
  }));
}
