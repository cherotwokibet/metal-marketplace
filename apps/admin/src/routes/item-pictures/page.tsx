import { Card, Load, MediaForm, Photos, Row, Stack, useCall, useData, useMay } from "@acme/panel-kit"
import { Photo } from "@medusajs/icons"
import { Badge, Button, Text } from "@medusajs/ui"
import type { RouteConfig, RouteHandle } from "@mercurjs/dashboard-sdk"
import { useState } from "react"
import { withCall } from "../../lib/metal"

export const config: RouteConfig = { label: "Item pictures and videos", icon: Photo, group: "catalogue", rank: 11, permissions: ["products:view"] }
export const handle: RouteHandle = { permissions: "products:view" }

type Item = { product_id: string; title: string; status: string; media: string[] }

function Pictures() {
  const may = useMay()
  const call = useCall()
  const query = useData<{ items: Item[] }>("item-media")
  const [editing, setEditing] = useState("")
  return (
    <Load query={query}>
      {({ items }) => (
        <Card title="Item pictures and videos" note="Buyers see these on every workshop's version of the item. A workshop's own pictures come before them.">
          <Stack gap={20}>
            {!items.length && <Text>There are no items yet. Add one under Products.</Text>}
            {items.map((i) => (
              <Stack key={i.product_id}>
                <Row spread>
                  <Row><Text weight="plus">{i.title}</Text>{i.status !== "published" && <Badge size="2xsmall">Not in the shop yet</Badge>}{!i.media.length && <Badge size="2xsmall" color="orange">No pictures</Badge>}</Row>
                  {editing !== i.product_id && may("products", "edit") && <Button size="small" variant="secondary" onClick={() => setEditing(i.product_id)}>Change<span className="sr-only"> pictures of {i.title}</span></Button>}
                </Row>
                {editing === i.product_id
                  ? <MediaForm media={i.media} save={(media) => call(`item-media/${i.product_id}`, { media })} onDone={() => setEditing("")} />
                  : <Photos urls={i.media} />}
              </Stack>
            ))}
          </Stack>
        </Card>
      )}
    </Load>
  )
}

export default withCall(Pictures)
