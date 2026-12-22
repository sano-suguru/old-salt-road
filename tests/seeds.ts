import { checkValley } from './valley'

const start = process.threadCpuUsage()
checkValley(Number(process.env.OSR_SEEDS ?? 1000))
const { user, system } = process.threadCpuUsage(start)
console.log('検査スレッドのCPU時間', (user + system) / 1000, 'ms')
