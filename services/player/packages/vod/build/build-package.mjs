import fs from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const rootDir = resolve(__dirname, '..')

const packageJsonText = fs.readFileSync('./package.json', 'utf-8')

const packageJson = JSON.parse(packageJsonText)

delete packageJson.dependencies
delete packageJson.devDependencies
delete packageJson.scripts
delete packageJson.private

const adjustField = (field) => {
	if (typeof packageJson[field] === 'string') {
		packageJson[field] = packageJson[field].replace('./dist/', './')
	}
}

adjustField('main')
adjustField('module')
adjustField('types')

fs.writeFileSync('./dist/package.json', JSON.stringify(packageJson, null, 2), 'utf-8')

// Public brand artwork is loaded alongside the script, never embedded into JS.
const brandAsset = resolve(rootDir, 'public/qrvidea.svg')
fs.copyFileSync(brandAsset, resolve(rootDir, 'dist/qrvidea.svg'))

// 自动复制 vod-player.min.js 到 example 目录
// 用于本地测试嵌入
const distFile = resolve(rootDir, 'dist/vod-player.min.js')
const exampleFile = resolve(rootDir, 'example/vod-player.min.js')
const videoListExtendFile = resolve(rootDir, '../video-list-extend/example/vod-player.min.js')

// 仅在 test 环境才复制（用于本地测试嵌入）
// 优先从命令行参数读取，其次从环境变量读取
const args = process.argv.slice(2)
const modeArg = args.find((arg) => arg.startsWith('--mode='))?.split('=')[1]
const currentMode = modeArg || process.env.MODE || process.env.VITE_ENV || process.env.NODE_ENV

if (currentMode === 'test') {
  for (const exampleDir of ['example', '../video-list-extend/example']) {
    fs.copyFileSync(brandAsset, resolve(rootDir, exampleDir, 'qrvidea.svg'))
  }
	if (fs.existsSync(distFile)) {
		try {
			fs.copyFileSync(distFile, exampleFile)
			fs.copyFileSync(distFile, videoListExtendFile)
			console.log(currentMode, `${distFile} -> ${exampleFile}`)
			console.log(currentMode, `${distFile} -> ${videoListExtendFile}`)
		} catch (error) {
			console.error('✗ Failed to copy vod-player.min.js:', error)
		}
	} else {
		console.warn('⚠ dist/vod-player.min.js not found, skip copying')
	}
	const hlsDist = resolve(rootDir, 'dist/vod-player-hls.min.js')
	const hlsExample = resolve(rootDir, 'example/vod-player-hls.min.js')
	if (fs.existsSync(hlsDist)) {
		try {
			fs.copyFileSync(hlsDist, hlsExample)
			console.log(currentMode, `${hlsDist} -> ${hlsExample}`)
		} catch (error) {
			console.error('✗ Failed to copy vod-player-hls.min.js:', error)
		}
	}
	for (const name of ['vod-player-extras.min.js', 'vod-player-shop.min.js']) {
		const distFile = resolve(rootDir, `dist/${name}`)
		const exampleFile = resolve(rootDir, `example/${name}`)
		if (fs.existsSync(distFile)) {
			try {
				fs.copyFileSync(distFile, exampleFile)
				console.log(currentMode, `${distFile} -> ${exampleFile}`)
			} catch (error) {
				console.error(`✗ Failed to copy ${name}:`, error)
			}
		}
	}
}
