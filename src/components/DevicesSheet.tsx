import { AudioOutputIcon } from './ui/AudioOutputIcon'
import type { Device } from './useQueueData'

interface DevicesSheetProps {
  devices: Device[]
  activeDevice: string | null
  onClose: () => void
  primaryColor: string | null
}

function LaptopIcon() {
  return (
    <svg width="28" height="24" viewBox="0 0 22 19" fill="none">
      <rect x="1.5" y="1.5" width="19" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" opacity="0.85" />
      <rect x="7" y="5.5" width="8" height="5" rx="1" fill="currentColor" opacity="0.2" />
      <path d="M0 15.5h22" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
      <path d="M7.5 15.5L6 18.5h10l-1.5-3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />
    </svg>
  )
}

export function DevicesSheet({
  devices,
  activeDevice,
  onClose,
}: DevicesSheetProps) {
  return (
    <>
      {/* Header */}
      <div className="flex-shrink-0 flex items-center justify-between px-2 mb-5">
        <span className="text-lg font-bold tracking-tight text-[#E8E4FF]">Devices</span>
        <button
          onClick={onClose}
          className="p-1 rounded-md text-[#9B97B8] hover:text-[#E8E4FF] transition-colors cursor-pointer"
          aria-label="Close"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M9 3L3 9M3 3l6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {/* Device rows */}
      <div className="flex flex-col gap-2">
        {devices.map(device => {
          const isActive = activeDevice === device.id

          return (
            <div
              key={device.id}
              className="flex items-center gap-3 px-3 py-3 rounded-xl"
              style={{
                background: isActive ? 'rgba(255,255,255,0.06)' : 'transparent',
                border: isActive ? '1px solid rgba(255,255,255,0.12)' : '1px solid transparent',
              }}
            >
              {/* Icon */}
              <div
                className="flex-shrink-0 flex items-center justify-center w-8"
                style={{ color: isActive ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.35)' }}
              >
                {device.type === 'web'
                  ? <LaptopIcon />
                  : device.audioOutput
                    ? <AudioOutputIcon audioOutput={device.audioOutput} size={30} />
                    : (
                      <svg width="16" height="26" viewBox="0 0 12 21" fill="none">
                        <rect x="0.75" y="0.75" width="10.5" height="19.5" rx="2" stroke="currentColor" strokeWidth="1.3" opacity="0.85" />
                        <rect x="3.5" y="2.5" width="5" height="1" rx="0.5" fill="currentColor" opacity="0.4" />
                        <circle cx="6" cy="18.5" r="0.8" fill="currentColor" opacity="0.4" />
                      </svg>
                    )
                }
              </div>

              {/* Label */}
              <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                <p
                  className="text-base font-bold tracking-tight truncate leading-tight"
                  style={{ color: isActive ? '#E8E4FF' : 'rgba(255,255,255,0.4)' }}
                >
                  {device.type === 'ios' ? (device.audioOutput?.name ?? device.model ?? device.name) : device.name}
                </p>
                {device.model && (
                  <p className="text-sm tracking-tight text-[#6B6784] leading-tight">{device.model}</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
