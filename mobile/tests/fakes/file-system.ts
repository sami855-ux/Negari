export const files = new Set<string>()
export const Paths = { document: "phone:/documents" }

const join = (parts: (string | { uri: string })[]) => parts.map((part) => (typeof part === "string" ? part : part.uri)).join("/")

export class File extends Blob {
  uri: string
  constructor(...parts: (string | { uri: string })[]) {
    super(["photo"])
    this.uri = join(parts)
  }
  get exists() {
    return files.has(this.uri)
  }
  async copy(target: File) {
    files.add(target.uri)
  }
}

export class Directory {
  uri: string
  constructor(...parts: (string | { uri: string })[]) {
    this.uri = join(parts)
  }
  get exists() {
    return files.has(this.uri)
  }
  create() {
    files.add(this.uri)
  }
  delete() {
    for (const file of files) if (file.startsWith(this.uri)) files.delete(file)
  }
}
