import { Card, dayTime, type Dispute, Facts, Field, Form, Load, Phone, Photos, Stack, useAction, useCall, useData, useForm, useMay } from "@acme/panel-kit"
import { ExclamationCircle } from "@medusajs/icons"
import { StatusBadge, Textarea } from "@medusajs/ui"
import type { RouteConfig, RouteHandle } from "@mercurjs/dashboard-sdk"
import { Link } from "react-router-dom"
import { withCall } from "../../lib/metal"

export const config: RouteConfig = { label: "Problems", icon: ExclamationCircle, group: "work", rank: 3, permissions: ["metal_problems:view"] }
export const handle: RouteHandle = { permissions: "metal_problems:view" }

function Problems() {
  const query = useData<{ disputes: Dispute[] }>("disputes")
  return (
    <Load query={query}>
      {({ disputes }) => (
        <Stack>
          {!disputes.length && <Card title="Problems" note="No buyer has reported a problem." />}
          {disputes.map((d) => <Problem key={d.id} dispute={d} />)}
        </Stack>
      )}
    </Load>
  )
}

function Problem({ dispute: d }: { dispute: Dispute }) {
  const may = useMay()
  const call = useCall()
  const act = useAction()
  const f = useForm({ resolution: "" })
  return (
    <Card title={`Order #${d.display_no}`} note={`Reported ${dayTime(d.created_at)}`} action={<StatusBadge color={d.status === "open" ? "red" : "green"}>{d.status === "open" ? "Open" : "Resolved"}</StatusBadge>}>
      <Stack>
        <Facts rows={[
          ["Buyer", <>{d.buyer_name} {d.buyer_phone && <Phone number={d.buyer_phone} />}</>], ["Problem", d.reason],
          ["Workshop says", d.workshop_reply ?? "No reply yet"], ["Decision", d.resolution],
          ["Order", <Link className="text-ui-fg-interactive" to={`/metal-orders/${d.order_id}`}>Open order</Link>],
        ]} />
        <Photos urls={d.photos} />
        {d.status === "open" && may("metal_problems", "edit") && (
          <Form submit="Resolve" busy={act.isPending} onSubmit={() => act.mutate({ done: "Problem resolved", run: () => call(`disputes/${d.id}/resolve`, { resolution: f.values.resolution }) })}>
            <Field label="Decision" hint="The buyer and the workshop both see this"><Textarea {...f.bind("resolution")} required /></Field>
          </Form>
        )}
      </Stack>
    </Card>
  )
}

export default withCall(Problems)
