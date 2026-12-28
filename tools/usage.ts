// --help か -h が付いていれば、使い方だけを出して終える。
export function usage(text: string) {
  if (!process.argv.slice(2).some((a) => a === '--help' || a === '-h')) return
  console.log(text)
  process.exit()
}
