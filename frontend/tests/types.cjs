const ts = require(process.env.TS_MODULE || 'typescript')
const config = ts.getParsedCommandLineOfConfigFile('tsconfig.json', {}, {
  ...ts.sys, onUnRecoverableConfigFileDiagnostic: d => { throw Error(String(d.messageText)) }
})
const program = ts.createProgram(config.fileNames,config.options)
const issues = [...config.errors,...ts.getPreEmitDiagnostics(program)]
console.log('TypeScript',ts.version,ts.formatDiagnostics(issues, {
 getCurrentDirectory:ts.sys.getCurrentDirectory,getCanonicalFileName:f=>f,getNewLine:()=>'\n'
}))
if(issues.length)process.exitCode=1
else console.log('Strict checks passed')
