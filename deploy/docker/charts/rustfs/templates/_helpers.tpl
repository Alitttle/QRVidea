{{/*
Expand the name of the chart.
*/}}
{{- define "rustfs.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{- define "rustfs.fullname" -}}
{{- if .Values.fullnameOverride }}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- include "rustfs.name" . }}
{{- end }}
{{- end }}

{{- define "rustfs.labels" -}}
helm.sh/chart: {{ .Chart.Name }}-{{ .Chart.Version | replace "+" "_" }}
app.kubernetes.io/name: {{ include "rustfs.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
app: {{ include "rustfs.fullname" . }}
{{- end }}

{{- define "rustfs.selectorLabels" -}}
app.kubernetes.io/name: {{ include "rustfs.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
app: {{ include "rustfs.fullname" . }}
{{- end }}

{{- define "rustfs.namespace" -}}
{{- if .Values.namespaceOverride }}
{{- .Values.namespaceOverride }}
{{- else }}
{{- .Release.Namespace }}
{{- end }}
{{- end }}

{{- define "rustfs.secretName" -}}
{{- if .Values.secret.existingSecret }}
{{- .Values.secret.existingSecret }}
{{- else }}
{{- printf "%s-credentials" (include "rustfs.fullname" .) }}
{{- end }}
{{- end }}

{{/*
Object-store volume list ("erasure endpoints").
standalone → single volume (SNSD). distributed → one volume per Pod, crossing pods,
each Pod owning its own PV via volumeClaimTemplates.
Never point two volumes at the same physical disk: RustFS refuses to start.
*/}}
{{- define "rustfs.volumes" -}}
{{- if eq .Values.mode "distributed" }}
{{- $ns := include "rustfs.namespace" . }}
{{- $fullname := include "rustfs.fullname" . }}
{{- printf "http://%s-{0...%d}.%s-headless.%s.svc:%d/data" $fullname (sub (int .Values.replicas) 1) $fullname $ns (int .Values.service.endpoint.port) }}
{{- else }}
{{- printf "/data" }}
{{- end }}
{{- end }}
