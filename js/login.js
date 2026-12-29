import { html, useState, toast, blip, bump } from './lib.js';
import { info } from './store.js';
import { my } from './model.js';

// on Firebase: without a password I only exist in this browser
export function Password({ short }) {
  const [on, set] = useState(false),
    [pw, setPw] = useState(''),
    [old, setOld] = useState(''),
    [busy, setBusy] = useState(false),
    [bad, setBad] = useState(''),
    has = info.fire.hasPass();
  if (short && has && !on) return null;
  const save = async (e) => {
    e.preventDefault();
    if (pw.length < 8) return setBad('At least 8 characters.');
    if (pw.toLowerCase().includes(my().u)) return setBad("Don't use your username in it.");
    setBusy(true);
    setBad('');
    try {
      await info.fire.setPass(my().u, pw, old);
      set(false);
      setPw('');
      setOld('');
      toast('Saved. You can log in on any phone now');
      blip('win');
      bump();
    } catch (x) {
      setBad(x?.message || "That didn't work. Try again.");
    }
    setBusy(false);
  };
  return html`<div class="card stack tight"><h2>${has ? 'Your login' : "Don't lose your Life"}</h2><p>${has ? html`Log in on another phone with <b>@${my().u}</b> and your password.` : 'Right now your profile only lives in this browser. Set a password and you can log in on any phone, also from the icon on your Home Screen.'}</p>${
    on
      ? html`<form class="stack tight" onSubmit=${save}><input type="text" autocomplete="username" value=${my().u} readonly hidden />${has && html`<label for="po">Your password now</label><input id="po" class="fld" type="password" autocomplete="current-password" value=${old} onInput=${(e) => setOld(e.target.value)} />`}<label for="pn">${has ? 'New password' : 'Password, at least 8 characters'}</label><input id="pn" class="fld" type="password" autocomplete="new-password" maxlength="100" value=${pw} onInput=${(e) => setPw(e.target.value)} />${bad && html`<p class="bad" role="status">${bad}</p>`}<small>Use one you don't use anywhere else, and keep it: nobody can send you a new one.</small><div class="row"><button type="button" class="soft" onClick=${() => set(false)}>Cancel</button><button class="go" disabled=${busy || !pw}>${busy ? 'Saving…' : 'Save'}</button></div></form>`
      : html`<button class=${has ? 'soft' : 'go'} onClick=${() => set(true)}>${has ? 'Change password' : 'Set a password'}</button>`
  }</div>`;
}
