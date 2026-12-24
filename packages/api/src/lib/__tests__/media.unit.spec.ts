import { isVideo, itemMedia, productMedia } from "../media"

const shop = "https://shop.example/samples/gate.jpg"

describe("pictures and videos of an item", () => {
  it("knows a video by its ending", () => {
    expect(["a.mp4", "b.MOV", "c.webm"].every(isVideo)).toBe(true)
    expect(isVideo("https://x.example/mp4.jpg")).toBe(false)
  })
  it("keeps the chosen order, with videos last", () => {
    expect(productMedia({ images: [{ url: "2.jpg", rank: 1 }, { url: "1.jpg", rank: 0 }], metadata: { videos: ["v.mp4", 5] } })).toEqual(["1.jpg", "2.jpg", "v.mp4"])
    expect(productMedia({ images: null, metadata: null })).toEqual([])
  })
  it("puts the workshop's own first and drops samples once there is a real picture", () => {
    expect(itemMedia([], [shop, "b.jpg"])).toEqual([shop, "b.jpg"])
    expect(itemMedia(["own.jpg"], [shop, "b.jpg", "own.jpg"])).toEqual(["own.jpg", "b.jpg"])
    // A video alone still needs a picture for the card.
    expect(itemMedia(["own.mp4"], [shop])).toEqual(["own.mp4", shop])
  })
})
