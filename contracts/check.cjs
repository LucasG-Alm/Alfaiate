const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict')
const read = f => JSON.parse(fs.readFileSync(path.join(__dirname,f),'utf8'))
const validate = new (require('ajv'))({allErrors:true}).compile(read('project.schema.json'))
const light=read('examples/luz.json'), mixed=read('examples/misto.json')
for(const doc of [light,mixed]) assert(validate(doc),JSON.stringify(validate.errors))
for(const doc of [read('examples/invalido.json'), {...light, extra:true}, {...light, layers:[{...light.layers[0], opacity:2}]}, {...mixed, allOver:{...mixed.allOver,scale:0}}, {...light,colors:{}}, {...light, schemaVersion:2}]) assert.equal(validate(doc),false)
console.log('Contrato v1 OK | 2 válidos e 6 inválidos')

