import * as React from 'react';
import { ITheme } from './MainControl';

export interface ICameraCaptureProps {
    onCapture: (imageSrc: string) => void;
    theme: ITheme;
    showCamera: boolean;
}

export const CameraCapture: React.FC<ICameraCaptureProps> = React.memo(({ onCapture, theme, showCamera }) => {
    const videoRef = React.useRef<HTMLVideoElement>(null);
    const streamRef = React.useRef<MediaStream | null>(null);
    const [error, setError] = React.useState<string | null>(null);
    const [devices, setDevices] = React.useState<MediaDeviceInfo[]>([]);
    const [currentDeviceId, setCurrentDeviceId] = React.useState<string | undefined>(undefined);
    const isMountedRef = React.useRef<boolean>(true);

    React.useEffect(() => {
        isMountedRef.current = true;
        if (showCamera) {
            getDevices();
        }
        return () => {
            isMountedRef.current = false;
            stopCamera();
        };
    }, [showCamera]);

    React.useEffect(() => {
        if (showCamera && devices.length > 0 && isMountedRef.current) {
            startCamera(currentDeviceId);
        } else if (!showCamera) {
            // Stop camera if showCamera becomes false
            stopCamera();
        }
        return () => {
            // Cleanup on device change
            stopCamera();
        };
    }, [currentDeviceId, showCamera, devices.length]);

    const getDevices = async () => {
        if (!isMountedRef.current) return;
        try {
            const allDevices = await navigator.mediaDevices.enumerateDevices();
            const videoDevices = allDevices.filter(device => device.kind === 'videoinput');
            if (isMountedRef.current) {
                setDevices(videoDevices);
                if (videoDevices.length > 0) {
                    setCurrentDeviceId(videoDevices[0].deviceId);
                } else {
                    // Fallback if enumeration fails or no devices found, try starting generic
                    startCamera();
                }
            }
        } catch (err) {
            console.error("Error enumerating devices:", err);
            if (isMountedRef.current) {
                startCamera(); // Try starting anyway
            }
        }
    };

    const startCamera = async (deviceId?: string) => {
        if (!isMountedRef.current) return;
        stopCamera(); // Stop existing stream before starting new one
        try {
            const constraints: MediaStreamConstraints = {
                video: deviceId ? { deviceId: { exact: deviceId } } : {
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    facingMode: 'environment' // Prefer back camera
                }
            };
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            if (!isMountedRef.current) {
                // Component unmounted while getting stream, stop it
                stream.getTracks().forEach(track => track.stop());
                return;
            }
            streamRef.current = stream;
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
            if (isMountedRef.current) {
                setError(null);
            }

            // Refresh devices list after permission is granted
            // This fixes the issue where devices are not found on initial load before permission
            if (!deviceId && isMountedRef.current) {
                getDevices();
            }
        } catch (err) {
            console.error("Error accessing camera:", err);
            if (isMountedRef.current) {
                setError("Could not access camera. Please ensure permissions are granted.");
            }
        }
    };

    const stopCamera = () => {
        // Stop stream from ref if available
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => {
                track.stop();
            });
            streamRef.current = null;
        }
        // Also stop from video element if still attached
        if (videoRef.current && videoRef.current.srcObject) {
            const stream = videoRef.current.srcObject as MediaStream;
            stream.getTracks().forEach(track => track.stop());
            videoRef.current.srcObject = null;
        }
    };

    const handleSwitchCamera = React.useCallback(() => {
        if (devices.length > 1 && isMountedRef.current) {
            const currentIndex = devices.findIndex(d => d.deviceId === currentDeviceId);
            const nextIndex = (currentIndex + 1) % devices.length;
            setCurrentDeviceId(devices[nextIndex].deviceId);
        }
    }, [devices, currentDeviceId]);

    const handleCapture = React.useCallback(() => {
        if (videoRef.current && videoRef.current.videoWidth > 0 && videoRef.current.videoHeight > 0) {
            const canvas = document.createElement('canvas');
            canvas.width = videoRef.current.videoWidth;
            canvas.height = videoRef.current.videoHeight;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                // Use requestAnimationFrame for smoother capture
                requestAnimationFrame(() => {
                    if (videoRef.current && ctx) {
                        ctx.drawImage(videoRef.current, 0, 0);
                        // Use JPEG with quality for better performance
                        const imageSrc = canvas.toDataURL('image/jpeg', 0.9);
                        onCapture(imageSrc);
                    }
                });
            }
        }
    }, [onCapture]);

    const fileInputRef = React.useRef<HTMLInputElement>(null);

    const handleUploadClick = React.useCallback(() => {
        if (fileInputRef.current) {
            fileInputRef.current.click();
        }
    }, []);

    const handleFileChange = React.useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file && isMountedRef.current) {
            // Limit file size to prevent memory issues (10MB max)
            if (file.size > 10 * 1024 * 1024) {
                setError("File size too large. Please use an image smaller than 10MB.");
                return;
            }
            const reader = new FileReader();
            reader.onload = (e) => {
                if (isMountedRef.current) {
                    const imageSrc = e.target?.result as string;
                    if (imageSrc) {
                        onCapture(imageSrc);
                    }
                }
            };
            reader.onerror = () => {
                if (isMountedRef.current) {
                    setError("Error reading file. Please try again.");
                }
            };
            reader.readAsDataURL(file);
        }
        // Reset input to allow selecting same file again
        if (event.target) {
            event.target.value = '';
        }
    }, [onCapture]);

    return (
        <div style={{ position: 'relative', width: '100%', height: '100%', backgroundColor: 'black', display: 'flex', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }}>
            {/* Hidden File Input */}
            <input
                type="file"
                ref={fileInputRef}
                style={{ display: 'none' }}
                accept="image/*"
                onChange={handleFileChange}
            />

            {!showCamera ? (
                <div style={{ 
                    display: 'flex', 
                    flexDirection: 'column', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    color: 'white', 
                    padding: '20px',
                    textAlign: 'center',
                    gap: '20px'
                }}>
                    <div style={{ fontSize: '16px', marginBottom: '10px' }}>
                        Camera is disabled. Please upload an image.
                    </div>
                    <button
                        onClick={handleUploadClick}
                        style={{
                            padding: '12px 24px',
                            backgroundColor: theme.primaryColor,
                            color: theme.textColor,
                            border: 'none',
                            borderRadius: `${theme.borderRadius}px`,
                            cursor: 'pointer',
                            fontSize: '16px',
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.3)'
                        }}
                        title="Upload Image"
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                            <polyline points="17 8 12 3 7 8"></polyline>
                            <line x1="12" y1="3" x2="12" y2="15"></line>
                        </svg>
                        Upload Image
                    </button>
                </div>
            ) : error ? (
                <div style={{ 
                    display: 'flex', 
                    flexDirection: 'column', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    color: 'white', 
                    padding: '20px',
                    textAlign: 'center',
                    gap: '20px'
                }}>
                    <div style={{ fontSize: '16px', marginBottom: '10px' }}>
                        {error}
                    </div>
                    <button
                        onClick={handleUploadClick}
                        style={{
                            padding: '12px 24px',
                            backgroundColor: theme.primaryColor,
                            color: theme.textColor,
                            border: 'none',
                            borderRadius: `${theme.borderRadius}px`,
                            cursor: 'pointer',
                            fontSize: '16px',
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.3)'
                        }}
                        title="Upload Image"
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                            <polyline points="17 8 12 3 7 8"></polyline>
                            <line x1="12" y1="3" x2="12" y2="15"></line>
                        </svg>
                        Upload Image
                    </button>
                </div>
            ) : (
                <>
                    <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />

                    {/* Upload Button */}
                    <div
                        style={{
                            position: 'absolute',
                            bottom: '45px',
                            left: 'calc(50% - 100px)',
                            width: '40px',
                            height: '40px',
                            borderRadius: '50%',
                            backgroundColor: 'rgba(0,0,0,0.5)',
                            color: 'white',
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            cursor: 'pointer',
                            zIndex: 10,
                            border: '1px solid rgba(255,255,255,0.3)'
                        }}
                        onClick={handleUploadClick}
                        title="Upload Image"
                    >
                        {/* Upload Icon */}
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                            <polyline points="17 8 12 3 7 8"></polyline>
                            <line x1="12" y1="3" x2="12" y2="15"></line>
                        </svg>
                    </div>

                    {/* Switch Camera Button - Only show if multiple devices available */}
                    {devices.length > 1 && (
                        <div
                            style={{
                                position: 'absolute',
                                bottom: '45px',
                                left: 'calc(50% + 60px)',
                                width: '40px',
                                height: '40px',
                                borderRadius: '50%',
                                backgroundColor: 'rgba(0,0,0,0.5)',
                                color: 'white',
                                display: 'flex',
                                justifyContent: 'center',
                                alignItems: 'center',
                                cursor: 'pointer',
                                zIndex: 10,
                                border: '1px solid rgba(255,255,255,0.3)'
                            }}
                            onClick={handleSwitchCamera}
                            title="Switch Camera"
                        >
                            {/* Switch/Refresh Icon */}
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M23 4v6h-6"></path>
                                <path d="M1 20v-6h6"></path>
                                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
                            </svg>
                        </div>
                    )}

                    <div
                        style={{
                            position: 'absolute',
                            bottom: '30px',
                            left: '50%',
                            transform: 'translateX(-50%)',
                            width: '70px',
                            height: '70px',
                            borderRadius: '50%',
                            border: `4px solid white`,
                            backgroundColor: 'rgba(0,0,0,0.2)',
                            cursor: 'pointer',
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            zIndex: 10
                        }}
                        onClick={handleCapture}
                    >
                        <div
                            style={{
                                width: '56px',
                                height: '56px',
                                borderRadius: '50%',
                                backgroundColor: theme.primaryColor,
                                border: '2px solid white'
                            }}
                        />
                    </div>
                </>
            )}
        </div>
    );
});

CameraCapture.displayName = 'CameraCapture';
