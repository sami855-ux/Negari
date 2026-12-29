import Constants from "expo-constants"
import { router, useIsFocused } from "expo-router"
import { Bell, Camera, ChevronRight, CircleHelp, ClipboardList, Globe, KeyRound, Languages, LogOut, type LucideIcon } from "@/components/icons"
import { type ReactNode, useEffect, useState } from "react"
import { ActivityIndicator, Linking, StyleSheet, View } from "react-native"
import { Avatar, RoleTag } from "@/components/bits"
import { LanguageSwitch } from "@/components/language-switch"
import { Press } from "@/components/press"
import { OfflineBar, TabPage } from "@/components/screen"
import { Confirm } from "@/components/sheet"
import { Text } from "@/components/text"
import { toast } from "@/components/toast"
import { api } from "@/lib/api"
import { appendFile } from "@/lib/files"
import { date } from "@/lib/format"
import { useConfig, useSend } from "@/lib/hooks"
import { explain, useText } from "@/lib/i18n"
import { useOutbox } from "@/lib/outbox"
import { choosePhotos } from "@/lib/photos"
import { askForPush, pushStatus } from "@/lib/push"
import { useMe, useSession, useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Me } from "@/lib/types"

type RowProps = { icon: LucideIcon; title: string; hint?: string; onPress?: () => void; right?: ReactNode; danger?: boolean }

const Row = ({ icon: Icon, title, hint, onPress, right, danger }: RowProps) => {
  const inside = (
    <>
      <View style={[styles.icon, danger && { backgroundColor: colors.dangerSoft }]}>
        <Icon size={20} color={danger ? colors.danger : colors.ink} />
      </View>
      <View style={styles.rowText}>
        <Text look="strong" color={danger ? colors.danger : colors.ink}>
          {title}
        </Text>
        {hint && (
          <Text look="small" color={colors.muted}>
            {hint}
          </Text>
        )}
      </View>
      {right ?? (onPress && !danger && <ChevronRight size={20} color={colors.faint} />)}
    </>
  )
  return onPress ? (
    <Press depth={0.985} onPress={onPress} style={styles.row}>
      {inside}
    </Press>
  ) : (
    <View style={styles.row}>{inside}</View>
  )
}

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
            {me.email && (
              <Text color={colors.muted} numberOfLines={1}>
                {me.email}
              </Text>
            )}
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
          {me.role === "CITIZEN" && <Row icon={ClipboardList} title={t("reports.mine")} onPress={() => router.push("/reports")} />}
          <Row icon={KeyRound} title={t("profile.account")} onPress={() => router.push("/account")} />
          <Row icon={Languages} title={t("profile.language")} right={<LanguageSwitch onChange={(locale) => send({ path: "/me", method: "PATCH", body: { locale } })} />} />
          {push !== "unavailable" && (
            <Row icon={Bell} title={t("profile.notifications")} hint={t(push === "granted" ? "profile.notificationsOn" : "profile.notificationsOff")} onPress={togglePush} />
          )}
          <Row icon={CircleHelp} title={t("profile.help")} onPress={() => router.push("/help")} />
          {config?.webUrl && (
            <Row
              icon={Globe}
              title={t("profile.web")}
              hint={me.role === "OFFICER" || me.role === "ADMIN" ? t("profile.webHint") : undefined}
              onPress={() => Linking.openURL(config.webUrl).catch(() => {})}
            />
          )}
          <Row icon={LogOut} title={t("profile.signOut")} danger onPress={() => setIsLeaving(true)} />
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
  row: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 15, paddingVertical: 8 },
  icon: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: colors.fill },
  rowText: { flex: 1, gap: 1 },
})
