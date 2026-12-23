import { Card, dayTime, Field, Load, Row, Select, Stack, useAction, useCall, useData, useMay } from "@acme/panel-kit"
import { Users } from "@medusajs/icons"
import { Badge, Button, Text } from "@medusajs/ui"
import type { RouteConfig, RouteHandle } from "@mercurjs/dashboard-sdk"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { withCall } from "../../lib/metal"
import { ROLES, type StaffRole } from "../../lib/roles"

export const config: RouteConfig = { label: "Staff and roles", icon: Users, group: "office", rank: 7, permissions: ["users:view"] }
export const handle: RouteHandle = { permissions: "users:view" }

type Person = { id: string; email: string; name: string; role: StaffRole; is_set: boolean }
type Team = {
  me: { id: string; role: StaffRole }; staff: Person[]
  changes: { id: string; who: string; from: StaffRole | null; to: StaffRole; by: string; at: string }[]
}
const OPTIONS = (Object.keys(ROLES) as StaffRole[]).map((r): [string, string] => [r, ROLES[r].name])

function Staff() {
  const query = useData<Team>("staff")
  const navigate = useNavigate()
  const may = useMay()
  const owner = may("users", "manage")
  return (
    <Load query={query}>
      {({ me, staff, changes }) => (
        <Stack>
          {!staff.some((p) => p.is_set) && staff.length > 1 && (
            <Card title="Choose who does what" note="No roles are set yet, so everyone here can do everything. When you give the first person a role, you become the owner and everyone else starts on the order desk." />
          )}
          <Card title="Staff and roles" note={owner ? "A change takes effect the next time that person opens a page." : "Only an owner can change roles."}
            action={owner && <Button size="small" variant="secondary" onClick={() => navigate("/settings/users/invite")}>Invite someone</Button>}>
            <ul className="divide-y">
              {staff.map((p) => <li key={p.id} className="py-3"><Member key={p.role} person={p} me={p.id === me.id} editable={owner && p.id !== me.id} /></li>)}
            </ul>
          </Card>
          <Card title="What each role can do">
            <Stack gap={10}>{(Object.keys(ROLES) as StaffRole[]).map((r) => <div key={r}><Text size="small" weight="plus">{ROLES[r].name}</Text><Text size="small" className="text-ui-fg-subtle">{ROLES[r].scope}</Text></div>)}</Stack>
          </Card>
          {changes.length > 0 && (
            <Card title="Latest changes">
              <Stack gap={6}>{changes.map((c) => <Text key={c.id} size="small">{dayTime(c.at)}: {c.by} made {c.who === c.by ? "themselves" : c.who} {ROLES[c.to].name.toLowerCase()}{c.from && `, was ${ROLES[c.from].name.toLowerCase()}`}</Text>)}</Stack>
            </Card>
          )}
        </Stack>
      )}
    </Load>
  )
}

function Member({ person: p, me, editable }: { person: Person; me: boolean; editable: boolean }) {
  const call = useCall()
  const act = useAction()
  const [role, setRole] = useState(p.role)
  return (
    <Row spread>
      <Stack gap={2}>
        <Row><Text weight="plus">{p.name}</Text>{me && <Badge size="2xsmall">You</Badge>}{!p.is_set && <Badge size="2xsmall" color="orange">No role chosen</Badge>}</Row>
        {p.name !== p.email && <Text size="small" className="text-ui-fg-subtle">{p.email}</Text>}
      </Stack>
      {editable ? (
        <Row>
          <Field label=""><span className="sr-only">Role of {p.name}</span><Select value={role} onChange={(v) => setRole(v as StaffRole)} options={OPTIONS} /></Field>
          <Button size="small" variant="secondary" disabled={role === p.role && p.is_set} isLoading={act.isPending}
            onClick={() => act.mutate({ done: `${p.name} is now ${ROLES[role].name.toLowerCase()}`, run: () => call(`staff/${p.id}`, { role }) })}>Save</Button>
        </Row>
      ) : <Badge size="small">{ROLES[p.role].name}</Badge>}
    </Row>
  )
}

export default withCall(Staff)
