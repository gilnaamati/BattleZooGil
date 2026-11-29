var x_start = argument0
var y_start = argument1
var w = argument2
var h = argument3
var list = argument4
var list_2 = argument5;
var col = c_green;
//var col = argument5;
draw_rectangle(x_start,y_start,x_start + w,y_start+h,true);

var y_max = 0;

repeat (2)
{
    var size = ds_list_size(list);
    if size > 0
    {
        var x_step = w/size;
        
        var x_lines = 10;
        var y_lines = 5;
        var x_lines_step = w/x_lines;
        var y_lines_step = h/y_lines;
        var x_line_amount = size/x_lines;
           
        for (var i = 0; i < ds_list_size(list); i += 1)
        {
            var v = ds_list_find_value(list,i)
            if v > y_max
            {
                y_max = v; 
            }
        
        }
        if y_max > 0
        {
            var y_step = h/y_max;
            var y_line_amount = y_max/y_lines
            
            draw_set_font(font_small);
            draw_set_halign(fa_left);
           
            draw_set_colour(c_white);
             
            if col = c_green
            {         
                for (var i = 0; i < y_lines; i += 1)
                {
                    var text = string(round(y_max - y_line_amount * i))
                    draw_text(x_start-20,y_start + y_lines_step * i,text)
                }
                
                for (var i = 0; i < x_lines; i += 1)
                {
                    var text = string(round(0 + x_line_amount * i))
                    //draw_text(x_start + x_lines_step * i,y_start + h,text)
                }
            }
            for (var i = 1; i < ds_list_size(list); i += 1)
            {
                var xx1 = x_start + (i-1) * x_step 
                var yy1 = y_start + h - ds_list_find_value(list,(i-1)) * y_step
                var xx2 = x_start + (i) * x_step 
                var yy2 = y_start + h - ds_list_find_value(list,(i)) * y_step
                draw_line_colour(xx1,yy1,xx2,yy2,col,col);
                
            }
        }
    }
    list = list_2;
    col = c_red;
}