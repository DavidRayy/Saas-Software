import { randomBytes, scryptSync } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import readline from 'node:readline'
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true })
process.stdout.write('Password baru: ')
rl._writeToOutput = () => {}
rl.question('', (pw) => {
  rl.close(); console.log()
  if (pw.length < 1) { console.log('Tidak boleh kosong.'); process.exit(1) }
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(pw, salt, 64).toString('hex')
  writeFileSync('.env.local', `ADMIN_HASH=${salt}:${hash}\nSESSION_SECRET=${randomBytes(32).toString('hex')}\n`, { mode: 0o600 })
  console.log('Tersimpan di .env.local')
})
