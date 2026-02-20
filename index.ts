import type { Plugin } from "@opencode-ai/plugin"
import { readdir } from "node:fs/promises"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const BUNDLED_DIR = join(__dirname, "sounds")

function getSoundDir(): string {
  return process.env.AOE_SOUND_DIR ?? BUNDLED_DIR
}

async function listSounds(
  dir: string,
  prefix: string,
): Promise<string[]> {
  try {
    const files = await readdir(dir)
    return files.filter((f) => f.startsWith(prefix) && f.endsWith(".wav"))
  } catch {
    return []
  }
}

function pickRandom(files: string[]): string | undefined {
  if (files.length === 0) return undefined
  return files[Math.floor(Math.random() * files.length)]
}

async function play(dir: string, prefix: string) {
  const files = await listSounds(dir, prefix)
  const file = pickRandom(files)
  if (!file) return
  Bun.spawn(["afplay", join(dir, file)], {
    stdout: "ignore",
    stderr: "ignore",
  })
}

export const AoeSounds: Plugin = async () => {
  const dir = getSoundDir()
  const taskFiles = await listSounds(dir, "task_")

  if (taskFiles.length === 0) {
    console.warn("[opencode-aoe-sounds] No sound files found in", dir)
  }

  const playedForSession = new Set<string>()

  return {
    event: async ({ event }) => {
      if (event.type === "session.updated") {
        const id = (event as any).properties?.id
        if (id) playedForSession.delete(id)
      }

      if (event.type !== "session.idle") return
      const id = (event as any).properties?.id ?? "default"
      if (playedForSession.has(id)) return
      playedForSession.add(id)
      await play(dir, "task_")
    },
  }
}
