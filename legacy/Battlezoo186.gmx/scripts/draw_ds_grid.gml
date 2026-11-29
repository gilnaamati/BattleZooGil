var x_start = argument0;
var y_start = argument1;
var grid = argument2;
var grid_h = ds_grid_height(grid);
var grid_w = ds_grid_width(grid);
var int_x = 100;
var int_y = 20;
var font = font_small;

draw_set_color(c_white);
draw_set_font(font);
draw_set_halign(fa_left)

for (yy = 0; yy < grid_h; yy += 1)
{
    for (xx = 0; xx < grid_w; xx += 1) 
    {
        draw_text(x_start + xx * int_x,y_start + yy * int_y,ds_grid_get(grid,xx,yy));
    
    }

}


draw_set_color(c_black);