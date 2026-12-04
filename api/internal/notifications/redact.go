package notifications

import (
	"regexp"
	"strings"
)

// Mask recognizable sensitive fields before truncating, including in fallback
// text. This is not a DLP scanner.
var sensitiveField = regexp.MustCompile(`(?i)\b(otp|one[ -]time (?:password|code)|verification code|password|api[ _-]?key|access[ _-]?token|cvv|cvc)\b(\s*[:=]\s*)([^\s,;]+)`)
var oneTimeCode = regexp.MustCompile(`(?i)\b(otp|one[ -]time (?:password|code)|verification code)(\s+(?:is\s+)?)([0-9]{4,10})\b`)
var cardNumber = regexp.MustCompile(`\b(?:[0-9][ -]?){12,18}[0-9]\b`)

// redact masks recognizable sensitive fields.
func redact(text string) string {
	text = sensitiveField.ReplaceAllString(text, "$1$2[redacted]")
	text = oneTimeCode.ReplaceAllString(text, "$1$2[redacted]")
	text = cardNumber.ReplaceAllStringFunc(text, func(value string) string {
		digits := strings.NewReplacer(" ", "", "-", "").Replace(value)
		sum := 0
		for i := len(digits) - 1; i >= 0; i-- {
			n := int(digits[i] - '0')
			if (len(digits)-1-i)%2 == 1 {
				n *= 2
				if n > 9 {
					n -= 9
				}
			}
			sum += n
		}
		if sum > 0 && sum%10 == 0 {
			return "[redacted card number]"
		}
		return value
	})
	return text
}
