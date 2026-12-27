'use strict';
// What to do when a SmartSpectra session ends. Pure, so it can be tested without a camera.
const CODE = { invalidState: 1, auth: 2, config: 3, credits: 4, network: 5, server: 6, input: 7, processing: 8, slow: 14 };
const SIZES = [{ width: 640, height: 480 }, { width: 640, height: 360 }, { width: 320, height: 240 }];
const STOP = {
  [CODE.auth]: 'Presage did not accept this API key. Copy it again from your Presage dashboard.',
  [CODE.config]: 'SmartSpectra could not start with this setup. Update the app, then try again.',
  [CODE.credits]: 'This Presage account has no measurement credits left.',
  13: 'This Presage account cannot use the breathing signal.',
};
const LIMIT = 6; // tries in a row without a single reading

class Policy {
  constructor() { this.fails = 0; this.size = 0; this.slow = 0; }
  get camera() { return SIZES[this.size]; }
  reading() { this.fails = 0; }                 // a real reading arrived, so the next failure starts a fresh count
  next(code, message) {
    if (STOP[code]) return { retry: false, code, text: STOP[code] };
    if (code === CODE.slow && ++this.slow % 2 === 0 && this.size < SIZES.length - 1) this.size++;
    if (code === CODE.input && this.size > 0) this.size = 0; // this camera has no smaller picture
    if (++this.fails >= LIMIT) return { retry: false, code, text: GAVE_UP[code] || `Sensing stopped: ${message}` };
    return { retry: true, code, wait: Math.min(8000, 700 * 2 ** (this.fails - 1)), text: WHY[code] || 'Starting the camera again.' };
  }
}
const WHY = {
  [CODE.network]: 'Presage is slow to answer. Trying again.', [CODE.server]: 'Presage is busy. Trying again.',
  [CODE.slow]: 'The camera ran slowly. Starting it again.', [CODE.input]: 'The camera is busy. Trying again.',
};
const GAVE_UP = {
  [CODE.network]: 'Presage could not be reached. Check your internet connection, or try another network.',
  [CODE.server]: 'Presage is not answering right now. Try again in a few minutes.',
  [CODE.input]: 'The camera could not be opened. Close other apps that use it.',
  [CODE.slow]: 'This computer could not keep up with the camera. Close other apps, plug in the charger, and add light in front of you.',
};
module.exports = { Policy, CODE, SIZES };
