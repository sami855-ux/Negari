import { useEffect, useEffectEvent, useRef, useState } from "react"
import { hear, type MapProps, stateOf } from "./state"
import { mapPage } from "./page.generated"

type MapWindow = Window & { update: (state: unknown) => void }

export const Map = (props: MapProps) => {
  const frame = useRef<HTMLIFrameElement>(null)
  const [isReady, setIsReady] = useState(false)
  const state = JSON.stringify(stateOf(props))
  const listen = useEffectEvent((event: MessageEvent) => {
    if (event.source === frame.current?.contentWindow) hear(event.data, props, () => setIsReady(true))
  })
  useEffect(() => {
    window.addEventListener("message", listen)
    return () => window.removeEventListener("message", listen)
  }, [])
  useEffect(() => {
    if (isReady) (frame.current?.contentWindow as MapWindow)?.update(JSON.parse(state))
  }, [isReady, state])
  return <iframe ref={frame} title="Map" srcDoc={mapPage} style={{ flex: 1, width: "100%", height: "100%", border: 0, background: "#eceff0" }} />
}
