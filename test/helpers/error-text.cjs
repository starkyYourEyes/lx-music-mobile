// Shows the message of an error as it is, so that a test can tell which error has reached the interface.
const text = error => String(error?.message ?? error)
module.exports = { errorText: text, loadErrorText: text }
