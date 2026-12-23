# UTILITY FUNCS

# Span names for a given scope
# Arguments: $1 - scope name
span_names_for() {
	spans_from_scope_named $1 | jq '.name'
}

# Metric names for a given scope
# Arguments: $1 - scope name
metric_names_for() {
	metrics_from_scope_named $1 | jq '.name'
}

# Log names for a given scope
# Arguments: $1 - scope name
log_bodies_for() {
	logs_from_scope_named $1 | jq '.body.stringValue'
}

# Log event names for a given scope
# Arguments: $1 - scope name
log_event_names_for() {
	logs_from_scope_named $1 | jq '.eventName'
}

# Log record attributes for a given scope
# Arguments: $1 - scope name
log_attributes_for() {
	logs_from_scope_named $1 | jq ".attributes[]"
}

# Attributes for a given scope
# Arguments: $1 - scope name
span_attributes_for() {
	spans_from_scope_named $1 | \
		jq ".attributes[]"
}

# All resource attributes
resource_attributes_received() {
	spans_received | jq ".resource.attributes[]?"
}

# Spans for a given scope
# Arguments: $1 - scope name
spans_from_scope_named() {
	spans_received | jq ".scopeSpans[] | select(.scope.name == \"$1\").spans[]"
}

# Metrics for a given scope
# Arguments: $1 - scope name
metrics_from_scope_named() {
	metrics_received | jq ".scopeMetrics[] | select(.scope.name == \"$1\").metrics[]"
}

# Logs for a given scope
# Arguments: $1 - scope name
logs_from_scope_named() {
	logs_received | jq ".scopeLogs[] | select(.scope.name == \"$1\").logRecords[]"
}

# All spans received
spans_received() {
	jq ".resourceSpans[]?" ./collector/data.json
}

# All metrics received
metrics_received() {
	jq ".resourceMetrics[]?" ./collector/data.json
}

# All logs received
logs_received() {
	jq ".resourceLogs[]?" ./collector/data.json
}

# ASSERTION HELPERS

# Fail and display details if the expected and actual values do not
# equal. Details include both values.
#
# Inspired by bats-assert * bats-support, but dramatically simplified
# Arguments:
# $1 - actual result
# $2 - expected result
assert_equal() {
	if [[ $1 != "$2" ]]; then
		{
			echo
			echo "-- 💥 values are not equal 💥 --"
			echo "expected : $2"
			echo "actual   : $1"
			echo "--"
			echo
		} >&2 # output error to STDERR
		return 1
	fi
}

# Fail and display details if the command that bats `run` executes exits
# with a non-zero status. This function reads the $status and $output
# that `run` sets.
# Arguments: none
assert_command_finished_successfully() {
	if [[ "$status" -ne 0 ]]; then
		{
			echo
			echo "-- 💥 command failed 💥 --"
			echo "status : $status"
			echo "output : $output"
			echo "--"
			echo
		} >&2 # output error to STDERR
		return 1
	fi
}

# Fail and display details if the actual value is empty.
# Arguments: $1 - actual result
assert_not_empty() {
	EMPTY=(\"\")
	if [[ "$1" == "${EMPTY}" ]]; then
		{
			echo
			echo "-- 💥 value is empty 💥 --"
			echo "value : $1"
			echo "--"
			echo
		} >&2 # output error to STDERR
		return 1
	fi
}
