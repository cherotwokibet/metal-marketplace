import { Card, dayTime, Load, Row, Stack, useData } from "@acme/panel-kit"
import { ChatBubbleLeftRight } from "@medusajs/icons"
import { Button, StatusBadge, Text } from "@medusajs/ui"
import type { RouteConfig, RouteHandle } from "@mercurjs/dashboard-sdk"
import { useState } from "react"
import { withCall } from "../../lib/metal"

export const config: RouteConfig = { label: "Messages sent", icon: ChatBubbleLeftRight, group: "work", rank: 6, permissions: ["metal_messages:view"] }
export const handle: RouteHandle = { permissions: "metal_messages:view" }

type Log = { id: string; to: string; channel: "whatsapp" | "sms" | "none"; body: string; status: "sent" | "failed" | "not_configured"; error: string | null; created_at: string }
const STATE = { sent: ["Sent", "green"], failed: ["Failed", "red"], not_configured: ["Not set up", "orange"] } as const

function Messages() {
  const [failed, setFailed] = useState(false)
  const query = useData<{ alerts: Log[] }>(`alerts?failed=${failed}`)
  return (
    <Card title="Messages sent" note="The last 100 WhatsApp and SMS messages. Call the person if one failed."
      action={<Button size="small" variant={failed ? "primary" : "secondary"} aria-pressed={failed} onClick={() => setFailed(!failed)}>Only ones that didn't send</Button>}>
      <Load query={query}>
        {({ alerts }) => alerts.length ? (
          <ul className="divide-y">
            {alerts.map((a) => (
              <li key={a.id} className="py-3">
                <Stack gap={4}>
                  <Row spread>
                    <Text size="small" weight="plus">{a.to}, {dayTime(a.created_at)}{a.channel !== "none" && `, ${a.channel === "sms" ? "SMS" : "WhatsApp"}`}</Text>
                    <StatusBadge color={STATE[a.status][1]}>{STATE[a.status][0]}</StatusBadge>
                  </Row>
                  <Text size="small">{a.body}</Text>{a.error && <Text size="small" className="text-ui-fg-error">{a.error}</Text>}
                </Stack>
              </li>
            ))}
          </ul>
        ) : <Text>No messages here.</Text>}
      </Load>
    </Card>
  )
}

export default withCall(Messages)
