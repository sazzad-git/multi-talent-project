import * as path from 'path';
import * as fs from 'fs';
import appConfig from 'src/config/app.config';
// i need a static class that take a paths build a single path, check exist or not then delete files using storage

export class DiskDeleteFiles {
    static async deleteFiles(paths: string[]): Promise<void> {
        for (const filePath of paths) {
            try {
                // Check if file exists
                if (fs.existsSync(filePath)) {
                    // Delete the file
                    fs.unlinkSync(filePath);
                    // console.log(`Deleted file: ${filePath}`);
                }
            }
            catch (error) {
                console.error(`Error deleting file ${filePath}:`, error);
            }
        }
    }

    // delete file from attachment folder
    static async deleteFromAttachments(...fileNames: string[]): Promise<void> {
        const pathPrefix = this.buildPath(appConfig().storageUrl.rootUrl, appConfig().storageUrl.attachment);
        fileNames.forEach(file => {
            // check if file exist then delete
            const fullPath = this.buildPath(pathPrefix, file);
            this.deleteFile(fullPath);
        }) 
    }

    static deleteFile(pathStr: string): void {
        try {
            // Check if file exists
            if (fs.existsSync(pathStr)) {
                // Delete the file
                fs.unlinkSync(pathStr);
                // console.log(`Deleted file: ${pathStr}`);
            }
        }
        catch (error) {
            console.error(`Error deleting file ${pathStr}:`, error);
        }
    }

    static buildPath(...segments: string[]): string {
        return path.join(...segments);
    }
}

