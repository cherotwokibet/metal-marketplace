// The real package now depends on ES modules that Jest can't require. Mercur only uses it to
// clean product descriptions, which these tests don't cover, so tags are simply dropped.
const clean = (html) => String(html).replace(/<[^>]*>/g, "")
clean.defaults = { allowedTags: [], allowedAttributes: {} }
clean.simpleTransform = () => (tagName, attribs) => ({ tagName, attribs })
module.exports = clean
