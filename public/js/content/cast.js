// Speaking characters. Keys are what scripts use (`DASH: line`, `!!@DASH TEXT`).
// Each key has a rendered portrait and eye strip in assets/cast/ (tools/assets/build-portraits.mjs).
// sting (optional): a STINGS variant in audio/audio.js for this character's cut-ins. Without it, cut-ins pick a random low one.

export const CAST = {
  DASH:   { name: 'DASH LEXINGTON', color: '#d9a441' },
  BRIGGS: { name: 'CAPTAIN BRIGGS', color: '#7f9cc7', sting: 'brass' },
  VERA:   { name: 'VERA LEXINGTON', color: '#d97a90' },
  DOOLEY: { name: 'SGT. DOOLEY', color: '#7fb08a' },
  SAL:    { name: 'SAL', color: '#e0b25a' },
  ZERO:   { name: 'MADAME ZERO', color: '#b08be8' },
  PROF:   { name: 'THE PROFESSOR', color: '#d2c9a8' },
  PETE:   { name: 'LUCKY PETE', color: '#e08a5a' },
  KOW:    { name: 'MRS. KOWALSKI', color: '#c0aca4' },
  FENN:   { name: 'DOC FENN', color: '#93c9c2' },
  WORD:   { name: 'THE WORD', color: '#ff2a35', sting: 'word' },
  NICKEL: { name: 'NICKEL', color: '#e6d36a' },
  LOLA:   { name: 'LOLA VANCE', color: '#ff6f91' },
  // story mode (docs/story/bible.md §5)
  RUTH:   { name: 'RUTH ABERNATHY', color: '#c8c2b4' },
  POP:    { name: 'POP LEXINGTON', color: '#9fb4c9' },
  NORA:   { name: 'NORA HEALY', color: '#e0a07a' },
  PELL:   { name: 'LINUS PELL', color: '#c9b98f' },
  FOREMAN: { name: 'THE FOREMAN', color: '#a89a84' },   // the Gazette's press foreman (ch 1 bit part)
  TOMMY:  { name: 'TOMMY HEALY', color: '#f0c27a' },
  WALT:   { name: 'WALT KESSLER', color: '#a9b8a0' },
  MAGS:   { name: 'MAGS DELGADO', color: '#7fd0c8' },
  EDDIE:  { name: 'EDDIE RUIZ', color: '#d9b36a' },
  PENNY:  { name: 'OFFICER ASHCROFT', color: '#9fb0d9' },
  // chapters 3–10's culprits (docs/story/bible.md §6; Lola Vance, ch 9, is LOLA above)
  GUS:    { name: 'GUS FAIRWEATHER', color: '#b7a6c9' },
  CELESTE: { name: 'CELESTE AVERY', color: '#e07a8f' },
  BRANDT: { name: 'TOMAS BRANDT', color: '#8fb0c9' },
  PIKE:   { name: 'WENDELL PIKE', color: '#c9a35a' },
  QUIST:  { name: 'MIRABEL QUIST', color: '#9fc98f' },
  GREY:   { name: 'SILAS GREY', color: '#a0a0a8' },
  THORNE: { name: 'ELLERY THORNE', color: '#d8d8d8', sting: 'minor' },
  // bit parts
  WARDEN: { name: 'THE WARDEN', color: '#8d94a3' },
  ROSA:   { name: 'ROSA RUIZ', color: '#e0a0b0' },
  DELLA:  { name: 'DELLA MARSH', color: '#d49a7a' }
};
