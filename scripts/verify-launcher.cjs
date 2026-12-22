const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const manifest = JSON.parse(fs.readFileSync('launcher-manifest.json','utf8').replace(/^\uFEFF/,''));
const pkg = require('../package.json');
const lock = require('../package-lock.json');
assert.equal(manifest.schemaVersion,1);
assert.equal(manifest.version,pkg.version);
assert.equal(lock.version,pkg.version);
assert.equal(lock.packages[''].version,pkg.version);
assert.equal(manifest.id,pkg.build.appId);
assert.equal(manifest.platforms[0].detection.displayName,pkg.build.nsis.uninstallDisplayName);
assert.equal(manifest.platforms[0].installer.asset.replace('{version}',pkg.version),'QUINTA-Setup-'+pkg.version+'-x64.exe');
assert.equal(manifest.repository.owner,pkg.build.publish[0].owner);
assert.equal(manifest.repository.name,pkg.build.publish[0].repo);
if(process.env.GITHUB_REF_TYPE==='tag'){
 assert.match(process.env.GITHUB_REF_NAME,/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
 assert.equal(process.env.GITHUB_REF_NAME,'v'+pkg.version,'El tag debe coincidir con package.json');
}
if(process.argv.includes('--artifacts')){
 const dir='release';
 const installer='QUINTA-Setup-'+pkg.version+'-x64.exe';
 const names=[installer,installer+'.blockmap','latest.yml'];
 for(const name of names)assert(fs.statSync(path.join(dir,name)).size>0,'Falta '+name);
 const yaml=fs.readFileSync(path.join(dir,'latest.yml'),'utf8');
 assert(yaml.includes(pkg.version),'latest.yml no coincide con la versión');
 const sums=names.map(name=>createHash('sha256').update(fs.readFileSync(path.join(dir,name))).digest('hex')+'  '+name);
 fs.writeFileSync(path.join(dir,'SHA256SUMS'),sums.join('\n')+'\n');
}
console.log('Launcher manifest verified.');
