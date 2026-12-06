// Runs once, right after `ns create --template ember-nativescript-template`: gives the app the id the CLI chose,
// puts .gitignore back (npm leaves it out of packages), then removes itself and tools/.
const fs = require('fs');
const path = require('path');

module.exports = function (hookArgs) {
  const root = hookArgs.projectDir;

  try {
    const config = path.join(root, 'nativescript.config.ts');
    if (hookArgs.appId) {
      const source = fs.readFileSync(config, 'utf8');
      fs.writeFileSync(config, source.replace(/id: '[^']*'/, `id: '${hookArgs.appId}'`));
    }
    fs.copyFileSync(path.join(root, 'tools', 'dot.gitignore'), path.join(root, '.gitignore'));
  } catch (error) {
    console.log(error);
  }

  fs.rmSync(path.join(root, 'tools'), { recursive: true, force: true });
  fs.rmSync(path.join(root, 'hooks', 'after-createProject'), { recursive: true, force: true });
};
