Add-Type -AssemblyName System.Drawing

$assetRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\assets'))
$green = [System.Drawing.ColorTranslator]::FromHtml('#0D523F')
$gold = [System.Drawing.ColorTranslator]::FromHtml('#E8BE60')
$ivory = [System.Drawing.ColorTranslator]::FromHtml('#F7F5EE')

function New-BookPath([string]$part) {
    $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
    if ($part -eq 'outer') {
        $path.AddLine(319, 427, 280, 414)
        $path.AddLine(280, 414, 174, 533)
        $path.AddBezier(174, 533, 267, 576, 416, 640, 491, 659)
        $path.AddBezier(491, 659, 504, 666, 520, 666, 533, 659)
        $path.AddBezier(533, 659, 608, 640, 757, 576, 850, 533)
        $path.AddLine(850, 533, 744, 414)
        $path.AddLine(744, 414, 705, 427)
    } elseif ($part -eq 'left-stand') {
        $path.AddLine(174, 533, 482, 699)
        $path.AddLine(482, 699, 286, 799)
        $path.AddLine(286, 799, 346, 799)
        $path.AddLine(346, 799, 512, 721)
    } elseif ($part -eq 'right-stand') {
        $path.AddLine(850, 533, 542, 699)
        $path.AddLine(542, 699, 738, 799)
        $path.AddLine(738, 799, 678, 799)
        $path.AddLine(678, 799, 512, 721)
    } elseif ($part -eq 'left-page') {
        $path.AddBezier(512, 497, 469, 445, 388, 412, 325, 401)
        $path.AddLine(325, 401, 234, 527)
        $path.AddBezier(234, 527, 340, 550, 453, 595, 512, 649)
        $path.AddLine(512, 649, 512, 497)
    } elseif ($part -eq 'right-page') {
        $path.AddBezier(512, 497, 555, 445, 636, 412, 699, 401)
        $path.AddLine(699, 401, 790, 527)
        $path.AddBezier(790, 527, 684, 550, 571, 595, 512, 649)
        $path.AddLine(512, 649, 512, 497)
    }
    return $path
}

function Write-BrandPng([string]$filename, [int]$size, [bool]$solidBackground, [bool]$whiteOnly, [float]$scale) {
    $bitmap = [System.Drawing.Bitmap]::new($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.Clear([System.Drawing.Color]::Transparent)
    if ($solidBackground) { $graphics.Clear($green) }
    $ratio = $size / 1024.0
    $graphics.TranslateTransform([float]($size / 2), [float]($size / 2))
    $graphics.ScaleTransform([float]($ratio * $scale), [float]($ratio * $scale))
    $graphics.TranslateTransform(-512, -600)
    $outerPen = [System.Drawing.Pen]::new($ivory, 27)
    $innerPen = [System.Drawing.Pen]::new($(if ($whiteOnly) { $ivory } else { $gold }), 27)
    foreach ($pen in @($outerPen, $innerPen)) {
        $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
        $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
        $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    }
    $paths = @(
        @{ Path = (New-BookPath 'left-stand'); Pen = $outerPen },
        @{ Path = (New-BookPath 'right-stand'); Pen = $outerPen },
        @{ Path = (New-BookPath 'outer'); Pen = $outerPen },
        @{ Path = (New-BookPath 'left-page'); Pen = $innerPen },
        @{ Path = (New-BookPath 'right-page'); Pen = $innerPen }
    )
    foreach ($item in $paths) { $graphics.DrawPath($item.Pen, $item.Path) }
    $bitmap.Save((Join-Path $assetRoot $filename), [System.Drawing.Imaging.ImageFormat]::Png)
    foreach ($item in $paths) { $item.Path.Dispose() }
    $innerPen.Dispose()
    $outerPen.Dispose()
    $graphics.Dispose()
    $bitmap.Dispose()
}

Write-BrandPng 'logo.png' 1024 $true $false 1.0
Write-BrandPng 'icon.png' 1024 $true $false 1.0
Write-BrandPng 'play-store-icon.png' 512 $true $false 1.0
Write-BrandPng 'favicon.png' 48 $true $false 1.0
Write-BrandPng 'adaptive-icon-v2.png' 1024 $false $false 0.78
Write-BrandPng 'adaptive-icon.png' 1024 $false $false 0.78
Write-BrandPng 'splash-icon.png' 1024 $false $false 1.0
Write-BrandPng 'notification-icon.png' 256 $false $true 1.0
