import Constants from "expo-constants"
import { router, useIsFocused } from "expo-router"
import { Bell, CalendarDays, Camera, CircleHelp, ClipboardList, Globe, Languages, LogOut, Repeat, Palmtree, UserRound, UserRoundCheck } from "@/components/icons"
import { useEffect, useState } from "react"
import { ActivityIndicator, Linking, StyleSheet, View } from "react-native"
import { Avatar, RoleTag } from "@/components/bits"
import { LanguageSwitch } from "@/components/language-switch"
import { Line } from "@/components/line"
import { Press } from "@/components/press"
import { OfflineBar, TabPage } from "@/components/screen"
import { Confirm } from "@/components/sheet"
import { Text } from "@/components/text"
import { toast } from "@/components/toast"
import { api } from "@/lib/api"
import { awayLine } from "@/lib/away"
import { appendFile } from "@/lib/files"
import { date, dayOf } from "@/lib/format"
import { useConfig, useSend } from "@/lib/hooks"
import { explain, useText } from "@/lib/i18n"
import { useOutbox } from "@/lib/outbox"
import { choosePhotos } from "@/lib/photos"
import { askForPush, pushStatus } from "@/lib/push"
import { useMe, useSession, useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Me } from "@/lib/types"

const Picture = () => {
  const { t } = useText()
  const me = useMe()
  const tone = useTone()
  const { update } = useSession()
  const [isBusy, setIsBusy] = useState(false)
  const change = async () => {
    setIsBusy(true)
    try {
      const [photo] = await choosePhotos(1)
      if (!photo) return
      const form = new FormData()
      await appendFile(form, "avatar", photo)
      update(await api<Me>("/me/avatar", { method: "POST", body: form }))
      toast.success(t("profile.pictureSaved"))
    } catch (error) {
      toast.error(explain(error))
    } finally {
      setIsBusy(false)
    }
  }
  return (
    <Press onPress={change} disabled={isBusy} accessibilityLabel={t("profile.picture")}>
      <Avatar person={me} size={96} />
      <View style={[styles.camera, { backgroundColor: tone.base }]}>{isBusy ? <ActivityIndicator size={12} color={colors.white} /> : <Camera size={15} color={colors.white} />}</View>
    </Press>
  )
}

export default function ProfilePage() {
  const { t } = useText()
  const me = useMe()
  const { signOut, update } = useSession()
  const config = useConfig()
  const isFocused = useIsFocused()
  const { items } = useOutbox()
  const [push, setPush] = useState("unavailable")
  const [isLeaving, setIsLeaving] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const { send } = useSend<Me>({ onDone: update })

  useEffect(() => {
    if (isFocused) pushStatus().then(setPush)
  }, [isFocused])

  const isStaff = me.role !== "CITIZEN"
  const isOffice = me.role === "OFFICER" || me.role === "ADMIN"

  const togglePush = async () => {
    if (push === "granted" || push === "denied") return Linking.openSettings()
    if (await askForPush()) toast.success(t("push.on"))
    setPush(await pushStatus())
  }

  return (
    <>
      <TabPage>
        <View style={styles.person}>
          <Picture />
          <View>
            <Text look="title" accessibilityRole="header">
              {me.username}
            </Text>
            <Text color={colors.muted} numberOfLines={1}>
              {me.email ?? me.phone ?? t("account.telegram")}
            </Text>
          </View>
          <View style={styles.role}>
            <RoleTag role={me.role} />
            {me.region && (
              <Text look="small" color={colors.muted}>
                {me.region.name}
              </Text>
            )}
            <Text look="small" color={colors.muted}>
              {t("profile.since", { date: date(me.createdAt) })}
            </Text>
          </View>
        </View>
        <OfflineBar />
        <View>
          {me.role === "CITIZEN" && <Line icon={ClipboardList} title={t("reports.mine")} onPress={() => router.push("/reports")} />}
          {isStaff && <Line icon={Palmtree} title={t("away.title")} hint={awayLine(me.away)} onPress={() => router.push("/away")} />}
          {me.standsInFor.map(({ id, username, until }) => (
            <Line key={id} icon={UserRoundCheck} title={until ? t("away.standInUntil", { name: username, until: dayOf(until) }) : t("away.standIn", { name: username })} />
          ))}
          <Line icon={CalendarDays} title={t("plan.title")} onPress={() => router.push("/planned")} />
          {isOffice && <Line icon={Repeat} title={t("spots.title")} onPress={() => router.push("/trouble-spots")} />}
          <Line icon={UserRound} title={t("profile.account")} onPress={() => router.push("/account")} />
          <Line icon={Languages} title={t("profile.language")} right={<LanguageSwitch onChange={(locale) => send({ path: "/me", method: "PATCH", body: { locale } })} />} />
          {push !== "unavailable" && (
            <Line icon={Bell} title={t("profile.notifications")} hint={t(push === "granted" ? "profile.notificationsOn" : "profile.notificationsOff")} onPress={togglePush} />
          )}
          <Line icon={CircleHelp} title={t("profile.help")} onPress={() => router.push("/help")} />
          {config?.webUrl && (
            <Line
              icon={Globe}
              title={t("profile.web")}
              hint={isOffice ? t("profile.webHint") : undefined}
              onPress={() => Linking.openURL(config.webUrl).catch(() => {})}
            />
          )}
          <Line icon={LogOut} title={t("profile.signOut")} danger onPress={() => setIsLeaving(true)} />
        </View>
        <Text look="small" color={colors.muted}>
          {t("profile.version", { version: Constants.expoConfig?.version ?? "" })}
        </Text>
      </TabPage>
      <Confirm
        open={isLeaving}
        onClose={() => setIsLeaving(false)}
        title={t("profile.signOutAsk")}
        hint={items.length ? t("profile.signOutUnsent") : undefined}
        action={t("profile.signOut")}
        busy={isBusy}
        onConfirm={async () => {
          setIsBusy(true)
          await signOut()
        }}
      />
    </>
  )
}

const styles = StyleSheet.create({
  person: { alignItems: "flex-start", gap: 16 },
  camera: { position: "absolute", right: -2, bottom: -2, width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: colors.white, alignItems: "center", justifyContent: "center" },
  role: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 16, rowGap: 4 },
})
