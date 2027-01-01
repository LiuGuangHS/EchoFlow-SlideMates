import { useDropzone } from 'react-dropzone';

interface FileDialogOptions {
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  testId?: string;
  onFiles: (files: File[]) => void;
}

// The input stays mounted even when its trigger lives in a transient menu.
export function useFileDialog({ accept = 'image/*', multiple = false, disabled, testId, onFiles }: FileDialogOptions) {
  const { open, getInputProps } = useDropzone({
    multiple, disabled, noDrag: true, preventDropOnDocument: false,
    onDropAccepted: onFiles,
  });

  return {
    open,
    input: <input {...getInputProps({ accept, disabled })} data-testid={testId} />,
  };
}
