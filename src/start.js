'use strict';
// Some terminals set ELECTRON_RUN_AS_NODE, which would stop the window from opening.
const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
require('child_process').spawn(require('electron'), [require('path').join(__dirname, '..'), ...process.argv.slice(2)], { stdio: 'inherit', env })
  .on('close', (code) => process.exit(code || 0));
