import { expect, it } from "bun:test"
import { toMm } from "./size"

it("reads a size the way people write it", () => {
  expect(toMm("120", "cm")).toBe(1200)
  expect(toMm("1,200", "mm")).toBe(1200)
  expect(toMm("1 200", "mm")).toBe(1200)
  expect(toMm("1.200", "mm")).toBe(1200)
  expect(toMm("4,5", "ft")).toBe(1372)
  expect(toMm("1.476", "ft")).toBe(450)
  expect(toMm("90.5", "cm")).toBe(905)
  expect(toMm("5ft", "ft")).toBe(1524)
})

it("doesn't guess when it isn't one clear number", () => {
  for (const text of ["", "0", ".", "-120", "12OO", "5'6", "4x4", "1.2.3"]) expect(toMm(text, "cm")).toBeNull()
})
