import fs from 'node:fs';
import { chromium } from 'playwright-core';
// The machine's own Chromium or Chrome; nothing is downloaded.
const local = process.env.PB_CHROME ?? (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
export const launch = () => chromium.launch(local ? { executablePath: local } : { channel: 'chrome' });
