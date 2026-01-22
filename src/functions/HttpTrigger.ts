import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import puppeteer from "puppeteer-core";

export async function HttpTrigger(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    try {
        // Get URL from query parameter, default to example.com
        const url = request.query.get('url') || 'https://example.com';
        const takeScreenshot = request.query.get('screenshot') === 'true';
        const extractData = request.query.get('extract') === 'true';
        const generatePdf = request.query.get('pdf') === 'true';
        
        let browser;
        
        if (process.env.WEBSITE_INSTANCE_ID) {
            // ✅ Azure (Linux)
            const chromium = require("@sparticuz/chromium");
        
            browser = await puppeteer.launch({
                args: chromium.args,
                executablePath: await chromium.executablePath(),
                headless: true,
            });
        } else {
            // ✅ Local (Windows/Mac)
            const puppeteerLocal = require("puppeteer");
        
            browser = await puppeteerLocal.launch({
                headless: true,
            });
        }
        


        const page = await browser.newPage();
        await page.setViewport({ width: 1280, height: 720 });
        
        // Navigate to the URL
        await page.goto(url, { 
            waitUntil: 'networkidle0',
            timeout: 30000 
        });
        
        const title = await page.title();
        
        // Optionally take a screenshot
        let screenshot = null;
        if (takeScreenshot) {
            const screenshotBuffer = await page.screenshot({ 
                encoding: 'base64',
                fullPage: false 
            });
            screenshot = `data:image/png;base64,${screenshotBuffer}`;
        }

        // Optionally generate PDF
        let pdfBuffer: Buffer | null = null;
        if (generatePdf) {
            pdfBuffer = await page.pdf({
                format: 'A4',
                printBackground: true
            });
        }
        
        
        await browser.close();

        if (generatePdf && pdfBuffer) {
            return {
                status: 200,
                headers: {
                    "Content-Type": "application/pdf",
                    "Content-Disposition": "attachment; filename=page.pdf"
                },
                body: new Uint8Array(pdfBuffer)
            };
        }
        
        

        const response: any = {
            url: url,
            title: title,
            timestamp: new Date().toISOString(),
            environment: process.env.WEBSITE_INSTANCE_ID ? 'Azure' : 'Local'
        };

        if (screenshot) {
            response.screenshot = screenshot;
        }

        return {
            status: 200,
            jsonBody: response
        };
    } catch (error) {
        context.error('Error:', error);
        return {
            status: 500,
            jsonBody: { 
                error: error instanceof Error ? error.message : 'Unknown error',
                stack: error instanceof Error ? error.stack : undefined
            }
        };
    }
}

app.http('HttpTrigger', {
    methods: ['GET', 'POST'],
    authLevel: 'anonymous',
    handler: HttpTrigger
});
// ```

// ## How to Use the Updated Function:

// ### Basic Usage (just get title):
// ```
// http://localhost:7071/api/HttpTrigger
// ```

// ### Custom URL:
// ```
// http://localhost:7071/api/HttpTrigger?url=https://github.com
// ```

// ### Get Screenshot:
// ```
// http://localhost:7071/api/HttpTrigger?url=https://google.com&screenshot=true
// ```

// ### Extract Page Data:
// ```
// http://localhost:7071/api/HttpTrigger?url=https://stackoverflow.com&extract=true
// ```

// ### Combine Features:
// ```
// http://localhost:7071/api/HttpTrigger?url=https://github.com&screenshot=true&extract=true