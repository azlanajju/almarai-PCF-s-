import * as React from 'react';
import { CameraCapture } from './CameraCapture';
import { ImageEditor } from './ImageEditor';

export interface ITheme {
    primaryColor: string;
    textColor: string;
    borderRadius: number;
}

export interface IMainControlProps {
    onSave: (png: string) => void;
    onCapture: (imageSrc: string) => void;
    onCameraOpen: () => void;
    theme: ITheme;
    resetKey?: number;
    containerWidth: number;
    containerHeight: number;
    showCamera: boolean;
}

export const MainControl: React.FC<IMainControlProps> = React.memo(({ onSave, onCapture, onCameraOpen, theme, resetKey, containerWidth, containerHeight, showCamera }) => {
    const [mode, setMode] = React.useState<'camera' | 'editor'>('camera');
    const [capturedImage, setCapturedImage] = React.useState<string | null>(null);
    const previousResetKeyRef = React.useRef<number | undefined>(undefined);
    const hasNotifiedCameraOpenRef = React.useRef<boolean>(false);

    // Notify when camera opens (on initial mount)
    React.useEffect(() => {
        if (!hasNotifiedCameraOpenRef.current) {
            onCameraOpen();
            hasNotifiedCameraOpenRef.current = true;
        }
    }, [onCameraOpen]);

    // Handle reset when resetKey changes (only when it actually changes)
    React.useEffect(() => {
        if (resetKey !== undefined && resetKey !== previousResetKeyRef.current && resetKey > 0) {
            setCapturedImage(null);
            setMode('camera');
            previousResetKeyRef.current = resetKey;
            // Reset already handled in parent, but ensure we're in camera mode
        }
    }, [resetKey]);

    // Memoize callbacks to prevent unnecessary re-renders
    const handleCapture = React.useCallback((imageSrc: string) => {
        setCapturedImage(imageSrc);
        setMode('editor');
        onCapture(imageSrc);
    }, [onCapture]);

    const handleSave = React.useCallback((png: string) => {
        onSave(png);
    }, [onSave]);

    const handleCancel = React.useCallback(() => {
        setCapturedImage(null);
        setMode('camera');
        // Notify when switching back to camera mode
        onCameraOpen();
    }, [onCameraOpen]);

    return (
        <div style={{ width: '100%', height: '100%', overflow: 'hidden', fontFamily: 'Segoe UI, sans-serif' }}>
            {mode === 'camera' ? (
                <CameraCapture onCapture={handleCapture} theme={theme} showCamera={showCamera} />
            ) : (
                capturedImage && (
                    <ImageEditor
                        imageSrc={capturedImage}
                        onSave={handleSave}
                        onCancel={handleCancel}
                        theme={theme}
                        containerWidth={containerWidth}
                        containerHeight={containerHeight}
                    />
                )
            )}
        </div>
    );
});

MainControl.displayName = 'MainControl';
