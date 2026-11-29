var data_name = argument0
var start_mark = "START_GRID";
var end_mark = "END_GRID";
var file = file_text_open_read(working_directory + "\bz_data.txt") 
var text = file_text_read_string(file);
var start_line = 0;
var end_interval = 0;

var start_mark_found = false;

while start_mark_found = false
{
    start_line += 1;
    if string_pos(start_mark,text) != 0
    {
        if string_pos(data_name,text) != 0
        {
            start_mark_found = true;   
        }    
    }
    file_text_readln(file);
    text = file_text_read_string(file);
    
}

var grid_w = string_count(",",text) + 1;

end_mark_found = false;

while end_mark_found = false
{
    end_interval += 1;
    if string_pos(end_mark,text) != 0
    {
        if string_pos(data_name,text) != 0
        {
            end_mark_found = true;   
        }    
    }
    file_text_readln(file);
    text = file_text_read_string(file);
    
}

var grid_h = end_interval - 1;

file_text_close(file);

var grid = ds_grid_create(grid_w,grid_h);

file = file_text_open_read(working_directory + "\bz_data.txt");

repeat (start_line)
{
    file_text_readln(file);
}

for (var yy = 0; yy < grid_h; yy++)
{
    text = file_text_read_string(file);
    for (var xx = 0; xx < grid_w; xx++)    
    {
         var pos = string_pos(",", text);
         if pos != 0
         {
            val = string_copy(text,1,pos - 1);
            text = string_delete(text,1,pos);         
         } 
         else
         {
            val = text;
            file_text_readln(file);
         }
         ds_grid_set(grid,xx,yy,val);     
      }
}

file_text_close(file);

return grid;