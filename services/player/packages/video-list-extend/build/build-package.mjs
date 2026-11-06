import fs from 'fs'

const packageJsonText = fs.readFileSync('./package.json', 'utf-8')

const packageJson = JSON.parse(packageJsonText)

delete packageJson.dependencies
delete packageJson.devDependencies
delete packageJson.scripts
delete packageJson.private

// 调整路径，移除 ./dist/ 前缀
const adjustField = (field) => {
	if (typeof packageJson[field] === 'string') {
		packageJson[field] = packageJson[field].replace('./dist/', './')
	}
}

adjustField('main')
adjustField('module')
adjustField('types')

fs.writeFileSync('./dist/package.json', JSON.stringify(packageJson, null, 2), 'utf-8')
