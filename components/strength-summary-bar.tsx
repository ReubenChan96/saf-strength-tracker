interface StrengthSummaryBarProps {
  current: number
  ooc: number
  mc: number
  total: number
  allAccountedFor: boolean
  onSubmit: () => void
  submitting: boolean
  submitterName: string
}

export function StrengthSummaryBar({
  current,
  ooc,
  mc,
  total,
  allAccountedFor,
  onSubmit,
  submitting,
  submitterName,
}: StrengthSummaryBarProps) {
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-lg p-4 space-y-3">
      <div className="grid grid-cols-4 text-center">
        {[
          { label: 'CURR', value: current, color: 'text-green-600' },
          { label: 'OOC', value: ooc, color: 'text-amber-600' },
          { label: 'MC', value: mc, color: 'text-red-600' },
          { label: `/ ${total}`, value: current + ooc + mc, color: 'text-gray-900' },
        ].map((item) => (
          <div key={item.label}>
            <div className={`text-2xl font-bold ${item.color}`}>{item.value}</div>
            <div className="text-xs text-gray-500 font-medium">{item.label}</div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onSubmit}
        disabled={!allAccountedFor || submitting}
        className="w-full py-4 rounded-lg font-bold text-base transition-colors disabled:opacity-40 disabled:cursor-not-allowed bg-green-600 hover:bg-green-700 text-white"
      >
        {submitting ? 'Updating...' : 'Update Strength State'}
      </button>

      {!allAccountedFor && (
        <p className="text-center text-xs text-red-500">
          Mark all soldiers before submitting
        </p>
      )}

      {submitterName && (
        <p className="text-center text-xs text-gray-400">Submitting as {submitterName}</p>
      )}
    </div>
  )
}
